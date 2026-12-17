import type { ArtistQueryResult } from "../../../sanity.types"
import { stegaClean } from "@sanity/client/stega"

export type EpkEvent = NonNullable<ArtistQueryResult>["events"][number]

const eventDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

export function selectEpkEvents(events: readonly EpkEvent[], now = new Date()): EpkEvent[] {
  const today = eventDay.format(now)
  const datedEvents = events.flatMap((event) => {
    if (stegaClean(event.status) === "cancelled") return []
    const date = event.startsAt || event.eventDate
    const timestamp = date ? Date.parse(date) : NaN
    if (!Number.isFinite(timestamp)) return []

    // Date-only listings remain upcoming throughout their New York calendar day.
    const upcoming = event.startsAt
      ? timestamp >= now.getTime()
      : event.eventDate! >= today
    return [{ event, timestamp, upcoming }]
  })

  return datedEvents
    .sort((a, b) => {
      if (a.upcoming !== b.upcoming) return a.upcoming ? -1 : 1
      return a.upcoming ? a.timestamp - b.timestamp : b.timestamp - a.timestamp
    })
    .slice(0, 2)
    .map(({ event }) => event)
}

export function formatEpkEventDate(event: EpkEvent): string {
  if (event.dateDisplay) return event.dateDisplay
  const date = event.startsAt || event.eventDate
  if (!date) return "TBA"
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeZone: event.startsAt ? "America/New_York" : "UTC",
  }).format(new Date(date))
}
