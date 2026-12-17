'use client'

import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {useClient} from 'sanity'
import {IntentLink} from 'sanity/router'
import {raEventId, raSourceUrl, validRaDate, newRaEvents, type RaPull, type RaEvent} from '@repo/event-import/resident-advisor'
import {raImportQuery} from '../../queries/ra-import'
import type {Event as EventDocument, RaImportQueryResult} from '../../../sanity.types'

type Snapshot = RaImportQueryResult

export function PullLatest({onImported}: {onImported: () => Promise<void>}) {
  const studioClient = useClient({apiVersion: '2026-11-01'})
  const client = useMemo(() => studioClient.withConfig({useCdn: false, stega: false, perspective: 'raw', maxRetries: 0}), [studioClient])
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [source, setSource] = useState('https://ra.co/promoters/198351')
  const [artistId, setArtistId] = useState('')
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [created, setCreated] = useState<{id: string; title: string}[]>([])

  const load = useCallback(async () => {
    const result = await client.fetch<Snapshot>(raImportQuery)
    setSnapshot(result)
    setSource(result.board?.raSourceUrl ?? 'https://ra.co/promoters/198351')
    setArtistId(result.board?.artistId ?? '')
  }, [client])

  useEffect(() => {
    let active = true
    client.fetch<Snapshot>(raImportQuery).then(result => {
      if (!active) return
      setSnapshot(result)
      setSource(result.board?.raSourceUrl ?? 'https://ra.co/promoters/198351')
      setArtistId(result.board?.artistId ?? '')
    }).catch(cause => {if (active) setError(cause instanceof Error ? cause.message : 'Import settings could not load.')})
    return () => {active = false}
  }, [client])

  const dirty = !snapshot?.board?.raSourceUrl || source !== snapshot.board.raSourceUrl || artistId !== (snapshot.board.artistId ?? '')

  async function saveSource() {
    if (running.current || !snapshot) return
    running.current = true
    setBusy(true); setError(''); setMessage('')
    try {
      const url = raSourceUrl(source)
      if (url.includes('/dj/') && !artistId) throw new Error('Choose the local artist represented by this RA artist profile.')
      if (!url.includes('/dj/') && artistId) throw new Error('An artist mapping is only used for an RA artist profile, not a promoter or event.')
      let transaction = client.transaction()
      if (!snapshot.board) transaction = transaction.create({_id: 'backstageBoard', _type: 'backstageBoard', focusMode: 'nextEvent'})
      transaction = transaction.patch('backstageBoard', patch => {
        let guarded = snapshot.board ? patch.ifRevisionId(snapshot.board._rev) : patch
        guarded = guarded.set({raSourceUrl: url})
        return artistId ? guarded.set({raImportArtist: {_type: 'reference', _ref: artistId}}) : guarded.unset(['raImportArtist'])
      })
      await transaction.commit()
      await load()
      setMessage('Source saved. Pull the latest when you are ready.')
    } catch (cause) {setError(cause instanceof Error ? cause.message : 'Source could not be saved. Refresh before trying again.')}
    finally {running.current = false; setBusy(false)}
  }

  async function pull() {
    if (running.current || dirty || !snapshot?.board) return
    running.current = true
    setBusy(true); setError(''); setMessage(''); setCreated([])
    try {
      const token = client.config().token
      if (typeof token !== 'string' || !token) throw new Error('This Studio session has no transferable Sanity token. No RA request was made; this authentication mode needs integration before imports can run.')
      const response = await fetch('/api/backstage/pull-latest', {
        method: 'POST', headers: {Authorization: `Bearer ${token}`}, signal: AbortSignal.timeout(60000),
      })
      const payload: unknown = await response.json()
      if (!response.ok) {
        const detail = payload && typeof payload === 'object' && 'error' in payload ? payload.error : null
        throw new Error(typeof detail === 'string' ? detail : `Pull failed with HTTP ${response.status}.`)
      }
      // Validate the transport before constructing any Sanity documents.
      if (!isRaPull(payload)) throw new Error('The import endpoint returned an invalid result. No events were created.')
      const current = await client.fetch<Snapshot>(raImportQuery)
      if (!current.board || current.board.raSourceUrl !== payload.sourceUrl || current.board.artistId !== snapshot.board.artistId) throw new Error('Import settings changed while reading RA. Refresh before trying again.')
      const mappedArtist = current.artists.find(artist => artist._id === current.board?.artistId)
      if (payload.sourceUrl.includes('/dj/') && !mappedArtist?.name) throw new Error('Choose a named local artist for this RA artist profile before importing.')
      if (!payload.sourceUrl.includes('/dj/') && current.board.artistId) throw new Error('Remove the artist mapping when using a promoter or single-event source.')
      const fresh = newRaEvents(payload.events, current.events.map(event => event.eventUrl))
      const drafts = fresh.map((event): Omit<EventDocument, '_createdAt' | '_updatedAt' | '_rev'> & {title: string} => {
        const id = crypto.randomUUID()
        return {
          _id: `drafts.${id}`, _type: 'event' as const,
          title: event.title,
          slug: {_type: 'slug' as const, current: `ra-${event.id}`},
          eventUrl: event.url,
          ...(event.date.length === 10 ? {eventDate: event.date} : {startsAt: event.date}),
          ...(event.endsAt && event.endsAt.length > 10 ? {endsAt: event.endsAt} : {}),
          ...(event.venue ? {venue: event.venue} : {}),
          ...(event.location ? {location: event.location} : {}),
          ...(event.organizer ? {organizer: event.organizer} : {}),
          summary: (event.description || 'See the original Resident Advisor listing for event details.').slice(0, 500),
          status: 'tba' as const, showOnHome: false,
          ...(current.board?.artistId ? {lineup: [{_type: 'lineupArtist', _key: crypto.randomUUID(), artist: {_type: 'reference', _ref: current.board.artistId}, name: mappedArtist!.name!}]} : {}),
        } satisfies Omit<EventDocument, '_createdAt' | '_updatedAt' | '_rev'>
      })
      if (drafts.length) {
        // The board revision makes this batch atomic against another concurrent pull.
        let transaction = client.transaction().patch('backstageBoard', patch => patch.ifRevisionId(current.board!._rev).set({lastRaImportAt: new Date().toISOString()}))
        for (const draft of drafts) transaction = transaction.create(draft)
        await transaction.commit()
        setCreated(drafts.map(draft => ({id: draft._id, title: draft.title})))
      }
      setMessage(`${drafts.length} new draft(s) created; ${payload.events.length - fresh.length} existing listing(s) skipped.${payload.limited ? ' This trial reads at most five linked event pages; use a specific event URL for another listing.' : ''}${payload.skipped.length ? ` ${payload.skipped.join(' ')}` : ''} Review dates, lineup, artwork, and details in Studio before publishing. Existing events were left untouched.`)
      await load()
      await onImported()
    } catch (cause) {
      setError(`${cause instanceof Error ? cause.message : 'Pull failed.'} No automatic retry was attempted. If an import commit or refresh failed, inspect event drafts before another pull.`)
    } finally {running.current = false; setBusy(false)}
  }

  return <section data-slot="card" aria-labelledby="ra-import-heading">
    <h2 id="ra-import-heading">Bring your RA listings backstage.</h2>
    <p>Pull the latest from your public artist or promoter profile. New events become drafts; existing records stay untouched.</p>
    <fieldset disabled={busy || !snapshot} data-slot="import-fields">
      <legend>Resident Advisor source</legend>
      <label htmlFor="ra-source-url">Source URL</label>
      <input id="ra-source-url" type="url" value={source} onChange={event => setSource(event.target.value)} />
      <label htmlFor="ra-import-artist">Local artist (for an artist profile only)</label>
      <select id="ra-import-artist" value={artistId} onChange={event => setArtistId(event.target.value)}>
        <option value="">No artist mapping</option>
        {snapshot?.artists.map(artist => <option key={artist._id} value={artist._id}>{artist.name}</option>)}
      </select>
      <div data-slot="actions">
        <button type="button" onClick={saveSource} disabled={!dirty}>Save source</button>
        <button type="button" onClick={pull} disabled={dirty}>{busy ? 'Working…' : 'Pull the Latest'}</button>
      </div>
    </fieldset>
    {error ? <p role="alert" data-slot="notice">{error}</p> : null}
    <p role="status" aria-live="polite">{message}</p>
    {created.length ? <ul>{created.map(item => <li key={item.id}><IntentLink intent="edit" params={{id: item.id, type: 'event'}}>Review {item.title}</IntentLink></li>)}</ul> : null}
  </section>
}

function isRaPull(value: unknown): value is RaPull {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<RaPull>
  return typeof item.sourceUrl === 'string' && typeof item.limited === 'boolean' &&
    Array.isArray(item.skipped) && item.skipped.every(entry => typeof entry === 'string') &&
    Array.isArray(item.events) && item.events.every((event: RaEvent) => event &&
      typeof event.id === 'string' && raEventId(event.url) === event.id &&
      typeof event.title === 'string' && typeof event.date === 'string' && validRaDate(event.date) &&
      ['endsAt', 'venue', 'location', 'organizer', 'description'].every(key => {
        const field = event[key as keyof RaEvent]
        return field === undefined || typeof field === 'string'
      }))
}
