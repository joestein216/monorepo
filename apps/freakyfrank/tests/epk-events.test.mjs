import assert from 'node:assert/strict'
import test from 'node:test'
import { selectEpkEvents, formatEpkEventDate } from '../app/components/artists/epk-events.ts'

const now = new Date('2026-12-16T18:00:00Z')
const event = (title, startsAt, extra = {}) => ({ title, startsAt, ...extra })
const titles = (events) => selectEpkEvents(events, now).map(({ title }) => title)

test('caps at two upcoming events ordered nearest first without changing source order', () => {
  const events = [event('Later', '2027-01-01T03:00:00Z'), event('Next', '2026-12-18T03:00:00Z'), event('Middle', '2026-12-25T03:00:00Z')]
  assert.deepEqual(titles(events), ['Next', 'Middle'])
  assert.equal(events[0].title, 'Later')
})

test('fills remaining space with the most recent past event, ignoring stale status labels', () => {
  assert.deepEqual(titles([
    event('Old', '2026-11-01T02:00:00Z', { status: 'upcoming' }),
    event('Recent', '2026-12-12T03:00:00Z'),
    event('Next', '2026-12-18T03:00:00Z', { status: 'past' }),
  ]), ['Next', 'Recent'])
})

test('past-only events are newest first; cancelled and undated events do not fill slots', () => {
  assert.deepEqual(titles([
    event('Cancelled', '2026-12-18T03:00:00Z', { status: 'cancelled' }),
    event('Undated', null), event('Invalid', 'invalid'),
    event('Old', '2026-11-01T02:00:00Z'), event('Recent', '2026-12-12T03:00:00Z'),
  ]), ['Recent', 'Old'])
  assert.deepEqual(selectEpkEvents([], now), [])
})

test('date-only events use the New York calendar day and retain their displayed date', () => {
  const today = event('Today', null, { eventDate: '2026-12-16' })
  const yesterday = event('Yesterday', null, { eventDate: '2026-12-15' })
  const lateTonight = new Date('2026-12-17T04:30:00Z')
  assert.deepEqual(selectEpkEvents([yesterday, today], lateTonight), [today, yesterday])
  assert.equal(formatEpkEventDate(today), 'Dec 16, 2026')
  assert.equal(formatEpkEventDate({ ...today, dateDisplay: 'Friday night' }), 'Friday night')
})
