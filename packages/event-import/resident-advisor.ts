/** Public-page reader only: no RA sessions, private endpoints, retries, or challenge handling. */
export type RaEvent = {
  id: string
  url: string
  title: string
  date: string
  endsAt?: string
  venue?: string
  location?: string
  organizer?: string
  description?: string
  artistUrls: string[]
  promoterUrls: string[]
}

export type RaPull = {sourceUrl: string; events: RaEvent[]; skipped: string[]; limited: boolean}

export function raSourceUrl(value: string): string {
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.hostname !== 'ra.co' || url.port || url.username || url.password ||
      !/^\/(?:dj\/[a-z\d_-]+|promoters\/\d+|events\/\d+)\/?$/i.test(url.pathname) || url.search || url.hash) {
    throw new Error('Use an https://ra.co/dj/…, /promoters/…, or /events/… URL without query parameters.')
  }
  return `https://ra.co${url.pathname.replace(/\/$/, '')}`
}

export function raEventId(value: string | null | undefined): string | null {
  if (!value) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname === 'ra.co'
      ? url.pathname.match(/^\/events\/(\d+)\/?$/)?.[1] ?? null
      : null
  } catch { return null }
}

export function newRaEvents(events: readonly RaEvent[], existingUrls: readonly (string | null)[]): RaEvent[] {
  const seen = new Set(existingUrls.map(raEventId).filter(Boolean))
  return events.filter(event => {
    if (seen.has(event.id)) return false
    seen.add(event.id)
    return true
  })
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null
}
function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}
function identityUrls(value: unknown): string[] {
  const items = Array.isArray(value) ? value : [value]
  return items.flatMap(item => {
    const entity = record(item)
    const url = text(entity?.url) ?? text(entity?.['@id'])
    if (!url) return []
    try { return [raSourceUrl(url)] } catch { return [] }
  })
}

export function validRaDate(value: string): boolean {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const time = Date.parse(value)
    return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
  }
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:\d{2})$/i.test(value) && Number.isFinite(Date.parse(value))
}

/** Accept documented JSON-LD event facts, never infer dates, organizer credit, or identity from display names. */
export function eventsFromHtml(html: string): RaEvent[] {
  const results = new Map<string, RaEvent>()
  function visit(value: unknown, depth = 0) {
    if (depth > 30) return
    if (Array.isArray(value)) { value.forEach(item => visit(item, depth + 1)); return }
    const object = record(value)
    if (!object) return
    const types = Array.isArray(object['@type']) ? object['@type'] : [object['@type']]
    if (types.some(type => type === 'Event' || type === 'MusicEvent')) {
      const url = text(object.url) ?? text(object['@id'])
      const id = raEventId(url)
      const title = text(object.name)
      const date = text(object.startDate)
      if (id && title && date && validRaDate(date)) {
        const place = record(object.location)
        const address = record(place?.address)
        const organizer = record(Array.isArray(object.organizer) ? object.organizer[0] : object.organizer)
        const endsAt = text(object.endDate)
        results.set(id, {
          id, url: `https://ra.co/events/${id}`, title, date,
          ...(endsAt && validRaDate(endsAt) && Date.parse(endsAt) >= Date.parse(date) ? {endsAt} : {}),
          venue: text(place?.name),
          location: text(place?.address) ?? ([text(address?.streetAddress), text(address?.addressLocality), text(address?.addressRegion), text(address?.addressCountry)].filter(Boolean).join(', ') || undefined),
          organizer: text(organizer?.name),
          description: text(object.description),
          artistUrls: identityUrls(object.performer),
          promoterUrls: identityUrls(object.organizer),
        })
      }
    }
    Object.values(object).forEach(item => visit(item, depth + 1))
  }
  for (const match of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { visit(JSON.parse(match[1])) } catch { /* Other unrelated/malformed JSON-LD is not event data. */ }
  }
  return [...results.values()]
}

export function eventLinksFromHtml(html: string): string[] {
  return [...new Set([...html.matchAll(/\bhref\s*=\s*["'](?:https:\/\/ra\.co)?\/events\/(\d+)\/?(?:[?#][^"']*)?["']/gi)].map(match => `https://ra.co/events/${match[1]}`))]
}

async function readPublicPage(url: string, fetcher: typeof fetch): Promise<string> {
  const response = await fetcher(url, {
    redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(8000),
    headers: {Accept: 'text/html'},
  })
  if (!response.ok) throw new Error(`Resident Advisor returned HTTP ${response.status} for ${url}. Stopped; no retry or login recovery was attempted.`)
  if (!(response.headers.get('content-type') ?? '').includes('text/html')) throw new Error('Resident Advisor did not return a public HTML page.')
  const reader = response.body?.getReader()
  if (!reader) throw new Error('Resident Advisor returned an empty response.')
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const {done, value} = await reader.read()
      if (done) break
      size += value.length
      if (size > 2_000_000) throw new Error('Resident Advisor page exceeded the import size limit.')
      chunks.push(value)
    }
  } finally { await reader.cancel() }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
  const html = new TextDecoder().decode(bytes)
  if (/Attention Required!|Just a moment\.\.\.|cf-chl-/i.test(html)) throw new Error('Resident Advisor returned a challenge page. Stopped without attempting to bypass it.')
  return html
}

export async function pullResidentAdvisor(source: string, fetcher: typeof fetch = fetch, existingIds: readonly string[] = []): Promise<RaPull> {
  const sourceUrl = raSourceUrl(source)
  const html = await readPublicPage(sourceUrl, fetcher)
  const events = new Map(eventsFromHtml(html).map(event => [event.id, event]))
  const existing = new Set(existingIds)
  const allLinks = eventLinksFromHtml(html)
  const links = allLinks.filter(url => !events.has(raEventId(url)!) && !existing.has(raEventId(url)!))
  // Keep the first trial bounded; every click starts afresh and never auto-paginates.
  const limit = 5
  const skipped: string[] = []
  for (const url of links.slice(0, limit)) {
    const parsed = eventsFromHtml(await readPublicPage(url, fetcher))
    const event = parsed.find(item => item.id === raEventId(url))
    if (event) events.set(event.id, event)
    else skipped.push(`${url}: no supported structured event data with an explicit date.`)
  }
  if (!events.size && !allLinks.length) throw new Error('No supported event data or event links were found. The profile may have no listings, or its page format may not support this reader. No events were created.')
  const matched = [...events.values()].filter(event => {
    if (existing.has(event.id)) return false
    const matches = raEventId(sourceUrl) === event.id || event.artistUrls.includes(sourceUrl) || event.promoterUrls.includes(sourceUrl)
    if (!matches) skipped.push(`${event.url}: structured data does not explicitly link this event to the configured profile; review it separately using its event URL.`)
    return matches
  })
  const alreadyPresent = allLinks.filter(url => existing.has(raEventId(url)!)).length
  if (alreadyPresent) skipped.push(`${alreadyPresent} existing RA listing(s) were not fetched again.`)
  return {sourceUrl, events: matched.slice(0, limit), skipped, limited: links.length > limit || matched.length > limit}
}
