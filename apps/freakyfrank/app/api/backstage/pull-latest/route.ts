import {createClient} from '@sanity/client'
import {pullResidentAdvisor, raEventId} from '@repo/event-import/resident-advisor'
import {apiVersion, dataset, projectId} from '../../../../sanity/env'
import {raImportQuery} from '../../../../sanity/queries/ra-import'
import type {RaImportQueryResult} from '../../../../sanity.types'

export const maxDuration = 60

export async function POST(request: Request) {
  const headers = {'Cache-Control': 'no-store'}
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) return Response.json({error: 'Cross-origin import requests are not allowed.'}, {status: 403, headers})
  const authorization = request.headers.get('authorization')
  if (!authorization?.startsWith('Bearer ') || authorization.length > 8192) return Response.json({error: 'An authenticated Sanity editor session is required.'}, {status: 401, headers})
  const client = createClient({projectId, dataset, apiVersion, token: authorization.slice(7), useCdn: false, stega: false, maxRetries: 0, timeout: 10000})
  try {
    const project = await client.projects.getById(projectId)
    const members = project.members as Array<{id: string; isCurrentUser?: boolean; isRobot?: boolean; role?: string; roles?: Array<{name: string}>}>
    const member = members.find(item => item.isCurrentUser && !item.isRobot)
    const roles = member?.roles?.map(role => role.name) ?? (member?.role ? [member.role] : [])
    if (!roles.some(role => role === 'administrator' || role === 'editor')) return Response.json({error: 'Only project editors and administrators may pull listings.'}, {status: 403, headers})
  } catch {
    return Response.json({error: 'Could not verify this Sanity editor session. No RA request was made.'}, {status: 401, headers})
  }
  try {
    // The configured source comes from this project's content, never an arbitrary request URL.
    const snapshot = await client.fetch<RaImportQueryResult>(raImportQuery, {}, {perspective: 'raw'})
    const source = snapshot.board?.raSourceUrl
    if (!source) return Response.json({error: 'Save a Resident Advisor source in Backstage first.'}, {status: 400, headers})
    const result = await pullResidentAdvisor(source, fetch, snapshot.events.flatMap(event => {const id = raEventId(event.eventUrl); return id ? [id] : []}))
    return Response.json(result, {headers})
  } catch (cause) {
    const error = cause instanceof Error ? cause.message : 'The public listing could not be read.'
    return Response.json({error}, {status: 502, headers})
  }
}
