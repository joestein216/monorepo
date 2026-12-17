'use client'

import {useCallback, useEffect, useMemo, useState} from 'react'
import {useClient, useCurrentUser, type CurrentUser} from 'sanity'
import {IntentLink} from 'sanity/router'
import type {BackstageQueryResult} from './backstage-result'
import {backstageQuery} from '../../queries/backstage'
import {SanityImage} from '../../../app/components/site/sanity-image'
import styles from './backstage.module.css'
import {PullLatest} from './PullLatest'

type Event = BackstageQueryResult['events'][number]
type Opportunity = BackstageQueryResult['opportunities'][number]

export function canUseBackstage(user: Pick<CurrentUser, 'roles'> | null) {
  return Boolean(user?.roles.some(({name}) => name === 'administrator' || name === 'editor'))
}

function httpsHref(value: string | null | undefined) {
  if (!value) return undefined
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.href : undefined
  } catch { return undefined }
}

function raListingHref(value: string | null | undefined) {
  const href = httpsHref(value)
  if (!href) return undefined
  const url = new URL(href)
  return url.hostname === 'ra.co' && /^\/events\/\d+\/?$/.test(url.pathname) ? href : undefined
}

export function BackstageTool() {
  const user = useCurrentUser()
  return canUseBackstage(user) ? <BackstageBoard /> : <p role="alert">Backstage is available to editors and administrators.</p>
}

function BackstageBoard() {
  const userForMutation = useCurrentUser()
  const studioClient = useClient({apiVersion: '2026-11-01'})
  const client = useMemo(() => studioClient.withConfig({useCdn: false, perspective: 'published', stega: false, maxRetries: 0}), [studioClient])
  const [data, setData] = useState<BackstageQueryResult | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [loadedAt, setLoadedAt] = useState<Date | null>(null)

  const load = useCallback(async (signal?: AbortSignal) => {
    const result = await client.fetch<BackstageQueryResult>(backstageQuery, {}, {signal})
    setData(result)
    setLoadedAt(new Date())
  }, [client])

  useEffect(() => {
    const controller = new AbortController()
    client.fetch<BackstageQueryResult>(backstageQuery, {}, {signal: controller.signal}).then((result) => {
      if (controller.signal.aborted) return
      setData(result)
      setLoadedAt(new Date())
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Backstage could not load.')
    })
    return () => controller.abort()
  }, [client])

  async function refresh() {
    setRefreshing(true)
    setError('')
    try { await load() } catch (cause) { setError(cause instanceof Error ? cause.message : 'Refresh failed.') }
    finally { setRefreshing(false) }
  }

  async function feature(mode: 'nextEvent' | 'selected' | 'hidden', id?: string) {
    if (!canUseBackstage(userForMutation) || saving || !data) return
    setSaving(true)
    setError('')
    setMessage('')
    try {
      let patch = client.patch('backstageBoard').set({focusMode: mode})
      patch = mode === 'selected' && id ? patch.set({featuredItem: {_type: 'reference', _ref: id}}) : patch.unset(['featuredItem'])
      if (data.board) {
        await patch.ifRevisionId(data.board._rev).commit()
      } else {
        await client.transaction().createIfNotExists({_id: 'backstageBoard', _type: 'backstageBoard', focusMode: 'nextEvent'}).patch(patch).commit()
      }
      await load()
      setMessage(mode === 'hidden' ? 'Feature cleared. The item stays in its group.' : 'Backstage feature saved for everyone.')
    } catch (cause) {
      setError(`${cause instanceof Error ? cause.message : 'Could not save the feature.'} Refresh before trying again.`)
    } finally { setSaving(false) }
  }

  const now = loadedAt?.getTime() ?? 0
  const upcoming = data?.events.filter((event) => {
    if (event.status !== 'upcoming' || !event.startsAt) return false
    const start = Date.parse(event.startsAt)
    const end = event.endsAt ? Date.parse(event.endsAt) : start
    return Number.isFinite(start) && Number.isFinite(end) && end >= start && end > now
  }) ?? []
  const nextEvent = upcoming[0]
  const mode = data?.board?.focusMode ?? 'nextEvent'
  const selectedEvent = upcoming.find((item) => item._id === data?.board?.featuredId)
  const selectedOpportunity = data?.opportunities.find((item) => item._id === data.board?.featuredId)
  const featured = mode === 'hidden' ? undefined : mode === 'selected' ? selectedEvent ?? selectedOpportunity ?? nextEvent : nextEvent
  const featuredId = featured?._id
  const recentListings = data?.recentListings.filter((event) => raListingHref(event.eventUrl)) ?? []
  const eventText = (event: Event) => [event.title, event.dateDisplay || (event.startsAt ? new Intl.DateTimeFormat('en-US', {dateStyle: 'full', timeStyle: 'short', timeZone: 'America/New_York'}).format(new Date(event.startsAt)) : ''), [event.venue, event.location].filter(Boolean).join(' · '), event.summary, httpsHref(event.eventUrl)].filter(Boolean).join('\n\n')
  const mixes = (data?.artist?.audioEmbeds ?? []).filter((mix) => httpsHref(mix.sourceUrl))
  const pressAssets = (data?.artist?.pressAssets ?? []).filter((asset) => httpsHref(asset.url))
  const socials = (data?.artist?.externalLinks ?? []).filter((link) => httpsHref(link.href))

  async function copy(value: string, label: string) {
    setError('')
    setMessage('')
    try {
      await navigator.clipboard.writeText(value)
      setMessage(label + ' copied.')
    } catch {
      setError('Clipboard unavailable. Open the link or select the text to copy it manually.')
    }
  }

  const shareLink = (label: string, href: string) => <div data-slot="share-row">
    <a href={href} target="_blank" rel="noreferrer">{label} ↗</a>
    <button type="button" onClick={() => copy(href, label)}>Copy link</button>
  </div>

  const featureButton = (item: Event | Opportunity) => (
    <button type="button" disabled={saving || refreshing} aria-pressed={featuredId === item._id} aria-label={`${featuredId === item._id ? 'Unpin' : 'Pin'} ${item.title}`} onClick={() => feature(featuredId === item._id ? 'hidden' : 'selected', item._id)}>
      {featuredId === item._id ? 'Unpin' : 'Pin to focus'}
    </button>
  )

  const opportunityContent = (item: Opportunity) => <>
    <p>{item.summary}</p>
    {item.address ? <address>{item.address}</address> : null}
    {item.nextStep ? <p data-slot="next-step">Next: {item.nextStep}</p> : null}
    <div data-slot="actions">
      {(httpsHref(item.actionUrl) || httpsHref(item.sourceUrl)) ? <a href={httpsHref(item.actionUrl) || httpsHref(item.sourceUrl)} target="_blank" rel="noreferrer">{item.actionLabel || 'Visit the website'} ↗</a> : null}
      {featureButton(item)}
      <IntentLink intent="edit" params={{id: item._id, type: 'backstageOpportunity'}}>Edit opportunity</IntentLink>
    </div>
    <p data-slot="source">Source checked {item.sourceCheckedAt || 'date not recorded'}{httpsHref(item.sourceUrl) ? <> · <a href={httpsHref(item.sourceUrl)} target="_blank" rel="noreferrer">Source ↗</a></> : null}</p>
  </>

  return <div className={styles.board}>
    <header data-slot="board-heading">
      <div><p data-slot="eyebrow">Freaky Frank / Backstage</p><h1>Your Backstage.</h1><p>Your music, your appearances, your publicity. What’s next?</p></div>
      <div><button type="button" disabled={refreshing || saving} onClick={refresh}>{refreshing ? 'Refreshing…' : 'Refresh the view'}</button><p data-slot="source">{loadedAt ? `Snapshot · ${loadedAt.toLocaleString()}` : 'Loading your workspace…'}</p></div>
    </header>
    {error ? <p role="alert" data-slot="notice">{error}</p> : null}
    <p role="status" aria-live="polite" data-slot="save-message">{saving ? 'Saving feature…' : message}</p>
    <PullLatest onImported={load} />
    {data ? <main>
      <div data-slot="baseline">
        <section aria-labelledby="baseline-heading" data-slot="group">
          <header><p data-slot="eyebrow">The work so far</p><h2 id="baseline-heading">What you have.</h2><p>Your public presence and past appearances, ready to share.</p></header>
          <article data-slot="card" data-complete="true">
            <h3>Into: Haven</h3><p>Recurring nights, public event listings, and cross-platform promotion.</p>
            <ul>
              <li>Nov 27 · Black Friday / Mikey’s birthday: <a href="https://ra.co/events/2593144" target="_blank" rel="noreferrer">Resident Advisor</a> · <a href="https://r.shotgun.live/en/events/into-haven-black-friday" target="_blank" rel="noreferrer">Shotgun</a></li>
              <li>Dec 4 · Sounds So Sweet: <a href="https://ra.co/events/2597664" target="_blank" rel="noreferrer">RA</a></li>
              <li><a href="https://r.shotgun.live/en/artists/frankclementi" target="_blank" rel="noreferrer">Frank’s Shotgun profile and past events</a></li>
            </ul>
            <p data-slot="source">Public listings checked December 11, 2026.</p>
          </article>
          <article data-slot="card" data-complete="true">
            <h3>Freaky Frank</h3><p>An independent home for music, live footage, events, vinyl, archives, booking, and direct contact. A dedicated house-music press kit and reusable artist assets.</p>
            <div data-slot="actions"><a href="https://freakyfrank.com/" target="_blank" rel="noreferrer">Website ↗</a><a href="https://freakyfrank.com/epk" target="_blank" rel="noreferrer">House EPK ↗</a></div>
            <p data-slot="source">Homepage and content improvements merged December 9, 2026.</p>
          </article>
          <article data-slot="card" data-complete="true"><h3>Promotional partners</h3><p>Tasty Techno and Awakening Productions are credited as promoters on the November 27 and December 4 Into: Haven listings. Follow the organizer’s event history for more publicity receipts.</p><div data-slot="actions"><a href="https://ra.co/promoters/198351" target="_blank" rel="noreferrer">Tasty Techno on Resident Advisor ↗</a><a href="https://tastytechno.com/" target="_blank" rel="noreferrer">Tasty Techno website ↗</a></div><p data-slot="source">POSH organizer profile and further listings not yet verified.</p></article>
        </section>
        <section aria-labelledby="next-heading" data-slot="group">
          <header><p data-slot="eyebrow">Up next</p><h2 id="next-heading">What’s on the menu?</h2><p>Add your next appearance, flyer, or an existing event link. Bring your preferred agent to help maintain your calendar.</p></header>
          <article data-slot="card"><h3>{nextEvent ? nextEvent.title : 'What are you playing next?'}</h3>
            {nextEvent ? <><p>{nextEvent.dateDisplay || nextEvent.startsAt}</p><IntentLink intent="edit" params={{id: nextEvent._id, type: 'event'}}>Review event</IntentLink></> : <p>No upcoming event is recorded in this workspace yet. That does not mean nothing is happening.</p>}
            <div data-slot="actions"><IntentLink intent="create" params={{type: 'event'}}>Submit an event →</IntentLink></div>
            <p>Add or update the event in Studio and publish it here to make its details available for preparation. If it is already listed, include the original link.</p>
          </article>
          <article data-slot="card"><p data-slot="eyebrow">Next workflow · publicity</p><h3>Get the word out.</h3><p>Use your event details and artwork to prepare publicity for RA, Shotgun, POSH, social channels, and direct contacts. Share manually or use your preferred agent where supported, and keep the resulting listing links.</p><p data-slot="source">Current: event preparation and platform links. Cross-platform publishing and receipt tracking are not connected yet.</p></article>
          <article data-slot="card"><p data-slot="eyebrow">Next workflow · observe and respond</p><h3>Keep the conversation going.</h3><p>Review responses to your publicity, connect with people, and use available platform feedback and analytics to inform your next appearance.</p><p data-slot="source">Monitoring and analytics collection are not connected yet.</p></article>
        </section>
      </div>
      <section aria-labelledby="focus-heading" data-slot="spotlight">
        <header><p data-slot="eyebrow">In focus</p><h2 id="focus-heading">{featured?.title || 'Choose your next move.'}</h2></header>
        {featured && 'startsAt' in featured ? <div data-slot="event-focus">
          <div><p data-slot="date">{featured.dateDisplay || (featured.startsAt ? new Intl.DateTimeFormat('en-US', {dateStyle: 'full', timeStyle: 'short', timeZone: 'America/New_York'}).format(new Date(featured.startsAt)) : 'Date to be confirmed')}</p><address>{[featured.venue, featured.location].filter(Boolean).join(' · ')}</address><p>{featured.summary}</p><div data-slot="actions">{httpsHref(featured.eventUrl) ? <a href={httpsHref(featured.eventUrl)} target="_blank" rel="noreferrer">Open the event listing ↗</a> : null}<IntentLink intent="edit" params={{id: featured._id, type: 'event'}}>Edit event</IntentLink>{featureButton(featured)}</div></div>
          {featured.image ? <figure data-slot="frame"><SanityImage image={featured.image} alt={featured.image.alt} sizes="(max-width: 767px) 90vw, 28vw" /></figure> : null}
        </div> : featured && 'sourceUrl' in featured ? opportunityContent(featured) : <p>{mode === 'hidden' ? 'Nothing is featured. Everything is still available below.' : 'Submit your next event or share your music and press kit.'}</p>}
        <div data-slot="focus-options"><button type="button" disabled={saving || refreshing} onClick={() => feature('nextEvent')}>Follow the next event</button><span>Pin what you want to work on next. Your focus is shared with your authorized collaborator.</span></div>
      </section>

      <div data-slot="groups" data-publicity="true">
        <section aria-labelledby="promote-heading" data-slot="group">
          <header><p data-slot="eyebrow">01 / Promote</p><h2 id="promote-heading">Get the word out.</h2><p>Share your music, your story, and what’s coming up.</p></header>
          {upcoming.map((event) => <article data-slot="card" key={event._id}>
            <p data-slot="eyebrow">Upcoming event</p><h3>{event.title}</h3>
            <p>{event.dateDisplay || event.startsAt}</p>
            {event.image?.asset ? <figure data-slot="frame"><SanityImage image={event.image} alt={event.image.alt} sizes="(max-width: 767px) 90vw, 28vw" /></figure> : null}
            <details><summary>Event details and caption</summary><p data-slot="caption">{eventText(event)}</p></details>
            <div data-slot="actions"><button type="button" onClick={() => copy(eventText(event), 'Event details')}>Copy event details</button>
            {httpsHref(event.eventUrl) ? <a href={httpsHref(event.eventUrl)} target="_blank" rel="noreferrer">{raListingHref(event.eventUrl) ? 'Open RA listing' : 'Open event listing'} ↗</a> : null}
            {httpsHref(event.image?.src) ? <a href={httpsHref(event.image?.src)} target="_blank" rel="noreferrer">Open original artwork ↗</a> : null}
            <IntentLink intent="edit" params={{id: event._id, type: 'event'}}>Edit event</IntentLink>{featureButton(event)}</div>
          </article>)}
          <article data-slot="card">
            <p data-slot="eyebrow">Your public links</p><h3>Make an introduction.</h3><p>Send your website or a press kit to a promoter, venue, or collaborator.</p>
            {shareLink('Website', 'https://www.freakyfrank.com/')}
            {shareLink('House music EPK', 'https://www.freakyfrank.com/epk')}
          </article>
          {mixes.length ? <article data-slot="card">
            <p data-slot="eyebrow">Listen & share</p><h3>Let the music speak.</h3><p>Pick the mix that fits the person or the room.</p>
            {mixes.map((mix) => <div key={mix._key}>{shareLink(mix.title || 'Listen to mix', httpsHref(mix.sourceUrl)!)}</div>)}
          </article> : null}
          {pressAssets.length ? <article data-slot="card">
            <p data-slot="eyebrow">Press assets</p><h3>Give them what they need.</h3><p>Open the original headshot or logo when someone needs artwork.</p>
            {pressAssets.map((asset, index) => <div key={asset.url + ':' + index}>{shareLink(asset.label || 'Press asset', httpsHref(asset.url)!)}</div>)}
          </article> : null}
          {socials.length ? <article data-slot="card">
            <p data-slot="eyebrow">Your channels</p><h3>Keep the conversation going.</h3>
            {socials.map((link, index) => <div key={link.href + ':' + index}>{shareLink(link.label || 'Social profile', httpsHref(link.href)!)}</div>)}
          </article> : null}
          {!upcoming.length ? <article data-slot="card"><h3>What’s next on the calendar?</h3><p>When your next RA listing is reconciled here, its event details and artwork will be ready to share. Non-RA events can be added in Studio.</p><div data-slot="actions"><a href="https://ra.co/" target="_blank" rel="noreferrer">Resident Advisor ↗</a><IntentLink intent="create" params={{type: 'event'}}>Add an event</IntentLink></div></article> : null}
          {recentListings.length ? <details data-slot="card" open><summary>Recent RA listings ({recentListings.length})</summary><p>Use your event history when introducing yourself or revisiting a night.</p>{recentListings.map((event) => <div key={event._id}>{shareLink(event.title || 'RA listing', raListingHref(event.eventUrl)!)}{event.dateDisplay ? <p data-slot="source">{event.dateDisplay}</p> : null}</div>)}</details> : null}
        </section>
        {(['research', 'engage'] as const).map((group) => <details data-slot="opportunity-details" key={group}><summary>{group === 'research' ? 'More: venue research' : 'More: connections and open decks'}</summary><section aria-labelledby={`${group}-heading`} data-slot="group">
          <header><p data-slot="eyebrow">{group === 'research' ? '02 / Research' : '03 / Engage'}</p><h2 id={`${group}-heading`}>{group === 'research' ? 'Find the right rooms.' : 'Make the connection.'}</h2><p>{group === 'research' ? 'Discover venues and nights that fit your sound. Go listen, meet people, and learn the room.' : 'Follow a real opportunity with a mix, an introduction, or a conversation.'}</p></header>
          {!data.opportunities.some((item) => item.group === group) ? <p>No sourced opportunities here yet. Add one in Structure when ready.</p> : null}
          {data.opportunities.filter((item) => item.group === group).map((item) => <article data-slot="card" key={item._id}><h3>{item.title}</h3>{opportunityContent(item)}</article>)}
        </section></details>)}
      </div>
      <footer><p>Make this workspace your own. <IntentLink intent="create" params={{type: 'backstageOpportunity'}}>Add a venue or opportunity</IntentLink> as you discover it.</p><p>Event details come from your published records. Research and opportunities show their source and check date so you can decide what to pursue.</p></footer>
    </main> : null}
  </div>
}
