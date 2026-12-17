import test from 'node:test'
import assert from 'node:assert/strict'
import {raSourceUrl, raEventId, validRaDate, eventsFromHtml, pullResidentAdvisor, newRaEvents} from '../resident-advisor.ts'

const artist = 'https://ra.co/dj/freakyfrank'
const listing = 'https://ra.co/events/2593144'
const jsonLd = value => `<script type="application/ld+json">${JSON.stringify(value)}</script>`
const event = (extra = {}) => ({'@type': 'MusicEvent', name: 'Into: Haven', url: listing, startDate: '2026-11-27T22:00:00-05:00', performer: {'@type': 'Person', name: 'Freaky Frank', url: artist}, ...extra})
const htmlResponse = html => new Response(html, {headers: {'content-type': 'text/html'}})

test('allows only fixed RA public identity paths, never arbitrary fetch destinations', () => {
  assert.equal(raSourceUrl(`${artist}/`), artist)
  assert.equal(raSourceUrl('https://ra.co/promoters/198351'), 'https://ra.co/promoters/198351')
  for (const url of ['http://ra.co/dj/frank', 'https://ra.co.evil.test/dj/frank', 'https://ra.co@evil.test/dj/frank', 'https://localhost/events/12', 'https://ra.co/api/graphql', `${artist}?next=evil`, `${artist}#fragment`, 'https://user@ra.co/events/12']) assert.throws(() => raSourceUrl(url))
  assert.equal(raEventId('https://ra.co/events/2593144?tracking=1'), '2593144')
})

test('reads explicit JSON-LD facts without inferring organizer from artist or source', () => {
  const parsed = eventsFromHtml(jsonLd({'@graph': [event({location: {name: 'Haven Lounge', address: {streetAddress: '683 Grand St', addressLocality: 'Brooklyn'}}})]}))
  assert.equal(parsed.length, 1)
  assert.equal(parsed[0].id, '2593144')
  assert.equal(parsed[0].date, '2026-11-27T22:00:00-05:00')
  assert.equal(parsed[0].venue, 'Haven Lounge')
  assert.equal(parsed[0].organizer, undefined)
  assert.deepEqual(parsed[0].artistUrls, [artist])
})

test('does not infer timezone for naive times and rejects missing or invalid event facts', () => {
  assert.equal(validRaDate('2026-11-27'), true)
  assert.equal(validRaDate('2026-02-30'), false)
  assert.equal(validRaDate('2026-11-27T22:00:00'), false)
  assert.equal(eventsFromHtml(jsonLd([event({startDate: '2026-11-27T22:00:00'}), event({name: ''})])).length, 0)
})

test('discovers linked event details and verifies artist identity by URL', async () => {
  const calls = []
  const result = await pullResidentAdvisor(artist, async url => {
    calls.push(url)
    return htmlResponse(url === artist ? '<a href="/events/2593144">Event</a>' : jsonLd(event()))
  })
  assert.deepEqual(calls, [artist, listing])
  assert.equal(result.events.length, 1)
})

test('does not import unrelated profile recommendations based on artist display name', async () => {
  const result = await pullResidentAdvisor(artist, async () => htmlResponse(jsonLd(event({performer: {name: 'Freaky Frank'}}))))
  assert.equal(result.events.length, 0)
  assert.match(result.skipped[0], /does not explicitly link/)
})

test('direct event URLs do not require an inferred artist relationship', async () => {
  const result = await pullResidentAdvisor(listing, async () => htmlResponse(jsonLd(event({performer: undefined}))))
  assert.equal(result.events.length, 1)
})

test('HTTP blocks and redirects stop after one request without bypass or retry', async () => {
  for (const status of [403, 429, 302, 503]) {
    let calls = 0
    await assert.rejects(pullResidentAdvisor(artist, async (_url, options) => {
      calls++
      assert.equal(options.redirect, 'manual')
      assert.equal(options.headers.Authorization, undefined)
      return new Response('', {status})
    }), new RegExp(`HTTP ${status}`))
    assert.equal(calls, 1)
  }
})

test('challenge pages are failures rather than an empty successful import', async () => {
  await assert.rejects(pullResidentAdvisor(artist, async () => htmlResponse('<title>Just a moment...</title>')), /challenge page/)
})


test('matches existing draft/published records by RA ID and de-duplicates a source batch', () => {
  const first = eventsFromHtml(jsonLd(event()))[0]
  const second = {...first, id: '2597664', url: 'https://ra.co/events/2597664', title: 'Same title is not identity'}
  assert.deepEqual(newRaEvents([first, second, second], [`${listing}?tracking=1`, listing]), [second])
})

test('existing links do not consume the bounded new-event discovery budget', async () => {
  const calls = []
  const result = await pullResidentAdvisor(artist, async url => {
    calls.push(url)
    return htmlResponse(url === artist ? `<a href="/events/2593144">Old</a><a href="/events/2597664">New</a>` : jsonLd(event({url: 'https://ra.co/events/2597664'})))
  }, ['2593144'])
  assert.deepEqual(calls, [artist, 'https://ra.co/events/2597664'])
  assert.equal(result.events[0].id, '2597664')
})
