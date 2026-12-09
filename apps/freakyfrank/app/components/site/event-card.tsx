import Link from "next/link"
import { SanityImage } from "./sanity-image"
import type { SanityImageValue } from "../../../sanity/queries/image"

export type EventCardItem = {
  title?: string | null
  slug?: string | null
  chapterLabel?: string | null
  status?: string | null
  dateDisplay?: string | null
  startsAt?: string | null
  venue?: string | null
  location?: string | null
  summary?: string | null
  heroImage?: SanityImageValue | null
}

export type EventCardProps = {
  event: EventCardItem | null | undefined
  featured?: boolean
  href?: string | null
}

export function EventCard({ event, featured, href }: EventCardProps) {
  if (!event) return null

  const destination = href === undefined ? `/events/${event.slug}` : href

  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card">
      {event.heroImage ? (
        <div className="relative block bg-muted aspect-[4/3]">
          <SanityImage
            image={event.heroImage}
            alt={event.heroImage.alt || event.title || "event image"}
            fill
            sizes={
              featured
                ? "(max-width: 767px) 100vw, 66vw"
                : "(max-width: 767px) 100vw, 50vw"
            }
            className="object-cover"
          />
        </div>
      ) : null}
      <div className="p-6 sm:p-7">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
          {event.chapterLabel || "Event"}
        </p>
        <h3 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          {destination ? <Link className="underline-offset-4 hover:underline" href={destination}>{event.title}</Link> : event.title}
        </h3>
        {[event.dateDisplay, event.venue, event.location].filter(Boolean).length ? (
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            {[event.dateDisplay, event.venue, event.location].filter(Boolean).join(" · ")}
          </p>
        ) : null}
        <p className="mt-4 max-w-2xl leading-7 text-muted-foreground">{event.summary}</p>
        {destination ? <Link className="mt-5 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4" href={destination}>Event details</Link> : null}
      </div>
    </article>
  )
}
