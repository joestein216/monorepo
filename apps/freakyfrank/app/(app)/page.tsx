import type { Metadata } from "next"
import Link from "next/link"
import { stegaClean } from "@sanity/client/stega"

import { AlbumCard } from "../components/site/album-card"
import { EventCard } from "../components/site/event-card"
import { SanityImage } from "../components/site/sanity-image"
import { SiteHeader } from "../components/site/site-header"
import { SiteFooter } from "../components/site/site-footer"
import { getArtistBySlug, getArtistCards } from "../../sanity/queries/artists"
import { getHomeShareImageUrl } from "../../sanity/lib/image"
import { getAlbums, getEvents, getHomePage, getSiteSettings, type SiteEvent } from "../../sanity/queries/site"

export const revalidate = 300

const publicSiteUrl = "https://www.freakyfrank.com"

function webHref(value?: string | null) {
  if (!value) return undefined
  try {
    const url = new URL(value)
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined
  } catch {
    return undefined
  }
}

function emailHref(value?: string | null) {
  return value && /^[^\s@<>?&#]+@[^\s@<>?&#]+\.[^\s@<>?&#]+$/.test(value)
    ? `mailto:${value}`
    : undefined
}

function eventTime(event: SiteEvent) {
  const value = event.startsAt || event.eventDate
  const time = value ? Date.parse(value) : NaN
  return Number.isFinite(time) ? time : null
}

function eventPhase(event: SiteEvent, now: number, today: string) {
  const status = stegaClean(event.status)
  if (status === "cancelled") return "cancelled"
  if (status === "past") return "past"
  const ends = event.endsAt ? Date.parse(event.endsAt) : NaN
  if (Number.isFinite(ends)) return ends > now ? "upcoming" : "past"
  const starts = event.startsAt ? Date.parse(event.startsAt) : NaN
  if (Number.isFinite(starts)) return starts > now ? "upcoming" : "past"
  if (event.eventDate && /^\d{4}-\d{2}-\d{2}$/.test(event.eventDate)) {
    return event.eventDate >= today ? "upcoming" : "past"
  }
  return "unconfirmed"
}

function hostedVideo(value?: string | null) {
  const href = webHref(value)
  if (!href) return undefined
  const url = new URL(href)
  return url.protocol === "https:" && url.hostname === "cdn.sanity.io" &&
    url.pathname.startsWith("/files/e6kdq235/") ? href : undefined
}

export async function generateMetadata(): Promise<Metadata> {
  const [settings, home, frank] = await Promise.all([
    getSiteSettings(),
    getHomePage(),
    getArtistBySlug("freaky-frank"),
  ])

  const title = home?.seo?.metaTitle?.trim() || `${settings?.siteTitle || "DJ Freaky Frank"} | Music, Events & Booking`
  const description = home?.seo?.metaDescription?.trim() || settings?.siteDescription
  const socialImage = home?.seo?.openGraphImage ?? frank?.wordmark
  const socialImageUrl = getHomeShareImageUrl(socialImage)

  return {
    title,
    description: description || undefined,
    metadataBase: new URL(publicSiteUrl),
    alternates: { canonical: publicSiteUrl },
    openGraph: {
      title,
      description: description || undefined,
      type: "website",
      url: publicSiteUrl,
      siteName: settings?.siteTitle || "DJ Freaky Frank",
      images: socialImageUrl && socialImage ? [{ url: socialImageUrl, alt: socialImage.alt || undefined }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: description || undefined,
      images: socialImageUrl ? [{ url: socialImageUrl, alt: socialImage?.alt || "DJ Freaky Frank" }] : undefined,
    },
  }
}

export default async function HomePage() {
  const [settings, home, events, albums, artists, frank] = await Promise.all([
    getSiteSettings(),
    getHomePage(),
    getEvents(),
    getAlbums(),
    getArtistCards(),
    getArtistBySlug("freaky-frank"),
  ])
  const featuredAlbum =
    albums.find((album) => album.slug === home?.featuredAlbumSlug) ??
    albums.find((album) => album.showOnHome === true) ??
    albums[0]
  const featuredArtists = artists.filter((artist) => artist.slug !== "freaky-frank").slice(0, 3)
  const bookingEmail = home?.artistBookingEmail || frank?.bookingEmail
  const bookingHref = emailHref(bookingEmail)
  const inquiryHref = emailHref(home?.inquiryEmail)
  const mixes = (frank?.audioEmbeds ?? []).filter((mix) => webHref(mix.sourceUrl))
  const videos = (frank?.videos ?? []).filter((video) => hostedVideo(video.fileUrl) || webHref(video.externalUrl))
  const genres = (frank?.genres ?? []).filter(Boolean)
  const externalLinks = (home?.socialLinks ?? []).filter((link) => {
    const href = webHref(link.href)
    if (!href) return false
    return !["freakyfrank.com", "www.freakyfrank.com", "djfreakyfrank.com", "www.djfreakyfrank.com"].includes(new URL(href).hostname)
  })
  const now = Date.now()
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/New_York" }).format(now)
  const visibleEvents = events.filter((event) => event.showOnHome !== false || event.slug === home?.featuredEventSlug)
  const upcomingEvents = visibleEvents.filter((event) => eventPhase(event, now, today) === "upcoming")
    .sort((a, b) => (eventTime(a) ?? Infinity) - (eventTime(b) ?? Infinity))
  const recentEvents = visibleEvents.filter((event) => eventPhase(event, now, today) === "past")
    .sort((a, b) => (eventTime(b) ?? -Infinity) - (eventTime(a) ?? -Infinity))
  const unconfirmedEvents = visibleEvents.filter((event) => eventPhase(event, now, today) === "unconfirmed")
  const cancelledEvents = visibleEvents.filter((event) => eventPhase(event, now, today) === "cancelled")
  const featuredEventSlug = home?.featuredEventSlug
  const recordStore = externalLinks.find((link) => {
    const href = webHref(link.href)
    return href && new URL(href).hostname.replace(/^www\./, "") === "discogs.com"
  })
  const recordStoreHref = webHref(recordStore?.href)
  const archiveEvents = recentEvents.slice(3)
  const highlights = frank?.careerHighlights ?? []
  const visibleAlbums = featuredAlbum ? [featuredAlbum, ...albums.filter((album) => album.slug !== featuredAlbum.slug)] : []
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://www.freakyfrank.com/#organization",
        name: settings?.siteTitle,
        url: publicSiteUrl,
        email: home?.inquiryEmail,
        sameAs: home && home.socialLinks?.length ? home.socialLinks.map((link) => link.href) : '',
      },
      {
        "@type": "WebSite",
        "@id": "https://www.freakyfrank.com/#website",
        url: publicSiteUrl,
        name: settings?.siteTitle,
        description: settings?.siteDescription,
        publisher: { "@id": "https://www.freakyfrank.com/#organization" },
      },
    ],
  }

  return (
    <div className="frank-home min-h-screen bg-background text-foreground">
      <SiteHeader wordmark={frank?.wordmark} hasMusic={mixes.length > 0} hasEvents hasAlbums={visibleAlbums.length > 0} hasVideos={videos.length > 0} hasRecords={Boolean(recordStoreHref)} hasArtists={featuredArtists.length > 0} />

      <main id="main-content">
        <section aria-labelledby="home-heading" className="frank-hero">
          <div className={`mx-auto grid w-full max-w-6xl items-center gap-10 px-6 py-12 sm:py-16 lg:gap-14 lg:py-20 ${frank?.heroImage?.src ? "lg:grid-cols-[1.2fr_0.8fr]" : ""}`}>
            <div className="min-w-0">
              <p className="frank-eyebrow">
                {home?.eyebrow}
              </p>
              <h1
                id="home-heading"
                className="frank-title mt-5"
              >
                {home?.heading || frank?.name || "DJ Freaky Frank"}
              </h1>
              {frank?.positioning ? (
                <p className="frank-eyebrow mt-4">
                  {frank.positioning}
                </p>
              ) : null}
              <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
                {home?.introduction}
              </p>
              {genres.length ? (
                <ul aria-label="Musical styles" className="mt-5 flex flex-wrap gap-2">
                  {genres.map((genre) => <li key={genre} className="rounded-sm border border-border px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">{genre}</li>)}
                </ul>
              ) : null}
              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  className="frank-action frank-action-primary"
                  href={bookingHref || "#contact"}
                >
                  Book Frank
                </a>
                {mixes.length ? (
                  <Link className="frank-action frank-action-outline" href="#music">
                    Listen to mixes
                  </Link>
                ) : null}
                <Link className="frank-action frank-action-text" href="#contact">
                  Connect
                </Link>
              </div>
              <Link className="frank-action frank-action-text mt-4" href="/electronic-press-kit">
                Electronic press kit
              </Link>
            </div>
            {frank?.heroImage?.src ? (
              <div className="frank-portrait relative aspect-[4/5] w-full max-w-md justify-self-center overflow-hidden">
                <SanityImage
                  image={frank.heroImage}
                  alt={frank.heroImage.alt || frank.name || "DJ Freaky Frank"}
                  fill
                  priority
                  sizes="(max-width: 1023px) 90vw, 40vw"
                  className="object-contain"
                />
              </div>
            ) : null}
          </div>
        </section>

        {mixes.length ? (
          <section id="music" aria-labelledby="music-heading" className="border-b border-border">
            <div className="mx-auto w-full max-w-6xl px-6 py-12 sm:py-16">
              <h2 id="music-heading" className="frank-section-title">Listen</h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {mixes.map((mix) => (
                  <a key={mix._key || mix.sourceUrl} href={webHref(mix.sourceUrl)} className="frank-track">
                    <span className="flex min-w-0 items-start gap-3">
                      <span aria-hidden="true" className="frank-record" />
                      <span className="min-w-0">
                        <span className="block">{mix.title || "DJ mix"}</span>
                        {mix.details ? <span className="mt-2 block text-sm font-normal leading-6 text-muted-foreground">{mix.details}</span> : null}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm text-primary underline underline-offset-4">Listen ↗</span>
                  </a>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {videos.length ? (
          <section id="video" aria-labelledby="video-heading" className="border-b border-border">
            <div className="mx-auto w-full max-w-6xl px-6 py-12 sm:py-16">
              <h2 id="video-heading" className="frank-section-title">Behind the decks</h2>
              <p className="mt-4 max-w-2xl leading-7 text-muted-foreground">Live sets and moments from the dance floor.</p>
              <div className="mt-8 grid gap-6 sm:grid-cols-2">
                {videos.map((video) => {
                  const file = hostedVideo(video.fileUrl)
                  const external = webHref(video.externalUrl?.replaceAll("&amp;", "&"))
                  return (
                    <article key={video._key} className="overflow-hidden border border-border bg-card">
                      {file ? (
                        <video className="aspect-video w-full bg-black object-contain" controls playsInline preload="none" poster={webHref(video.poster?.src)} aria-label={video.title || "Live DJ performance"} src={file}>
                          <a href={file}>Open video</a>
                        </video>
                      ) : external && video.poster?.src ? (
                        <a href={external} className="relative block aspect-video overflow-hidden bg-muted" aria-label={video.title || "Watch live set"}>
                          <SanityImage image={video.poster} alt={video.poster.alt || video.title || "Live DJ performance"} fill sizes="(max-width: 639px) 100vw, 50vw" className="object-contain" />
                        </a>
                      ) : null}
                      <div className="p-5">
                        <h3 className="text-lg font-semibold">{video.title || "Live set"}</h3>
                        {video.caption ? <p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">{video.caption}</p> : null}
                        {external ? <a className="frank-action frank-action-text mt-2" href={external}>Watch the set ↗</a> : file ? <a className="frank-action frank-action-text mt-2" href={file}>Open video ↗</a> : null}
                      </div>
                    </article>
                  )
                })}
              </div>
            </div>
          </section>
        ) : null}

        <section id="events" aria-labelledby="events-heading" className="border-b border-border">
          <div className="mx-auto w-full max-w-6xl px-6 py-12 sm:py-16">
            <h2 id="events-heading" className="frank-section-title">Find Frank</h2>
            <h3 className="mt-8 text-xl font-semibold">Upcoming appearances</h3>
            {upcomingEvents.length ? (
              <div className="mt-5 grid gap-6 sm:grid-cols-2">
                {upcomingEvents.map((event) => <EventCard key={event.id} event={event} featured={event.slug === featuredEventSlug} href={webHref(event.eventUrl) || null} />)}
              </div>
            ) : (
              <p className="mt-4 leading-7 text-muted-foreground">No upcoming dates announced here yet. <a className="text-primary underline underline-offset-4" href="#contact">Connect with Frank</a> for booking inquiries.</p>
            )}
            {unconfirmedEvents.length ? (
              <div className="mt-10">
                <h3 className="text-xl font-semibold">Dates to be confirmed</h3>
                <div className="mt-5 grid gap-6 sm:grid-cols-2">
                  {unconfirmedEvents.map((event) => <EventCard key={event.id} event={event} href={webHref(event.eventUrl) || null} />)}
                </div>
              </div>
            ) : null}
            {cancelledEvents.length ? (
              <div className="mt-10">
                <h3 className="text-xl font-semibold">Cancelled appearances</h3>
                <div className="mt-5 grid gap-6 sm:grid-cols-2">
                  {cancelledEvents.map((event) => <EventCard key={event.id} event={event} href={webHref(event.eventUrl) || null} />)}
                </div>
              </div>
            ) : null}
            {recentEvents.length ? (
              <div className="mt-10">
                <h3 className="text-xl font-semibold">Recent appearances</h3>
                <div className="mt-5 grid gap-6 sm:grid-cols-2">
                  {recentEvents.slice(0, 3).map((event) => <EventCard key={event.id} event={event} featured={event.slug === featuredEventSlug} href={webHref(event.eventUrl) || null} />)}
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {recordStoreHref ? (
          <section id="records" aria-labelledby="records-heading" className="border-b border-border bg-card">
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-12 sm:py-16 md:flex-row md:items-center md:justify-between">
              <div className="max-w-2xl">
                <p className="frank-eyebrow">Vinyl</p>
                <h2 id="records-heading" className="frank-section-title mt-3">Dig through the crates</h2>
                <p className="mt-4 leading-7 text-muted-foreground">Explore Frank&apos;s record store on Discogs.</p>
              </div>
              <a href={recordStoreHref} className="frank-action frank-action-primary self-start whitespace-nowrap md:self-center">Shop records ↗</a>
            </div>
          </section>
        ) : null}

        {frank?.shortBio || highlights.length || archiveEvents.length ? (
          <section id="archives" aria-labelledby="archives-heading" className="border-b border-border">
            <div className="mx-auto w-full max-w-6xl px-6 py-12 sm:py-16">
              <h2 id="archives-heading" className="frank-section-title">From the archives</h2>
              {frank?.activeSince ? <p className="frank-eyebrow mt-4">Active since the {frank.activeSince}</p> : null}
              {frank?.shortBio ? <p className="mt-4 max-w-3xl whitespace-pre-line leading-7 text-muted-foreground">{frank.shortBio}</p> : null}
              {highlights.length ? (
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {highlights.map((highlight, index) => (
                    <article key={index} className="border border-border bg-card p-5">
                      {highlight.label ? <p className="frank-eyebrow">{highlight.label}</p> : null}
                      <h3 className="mt-2 font-semibold">{highlight.title}</h3>
                      {highlight.description ? <p className="mt-2 text-sm leading-6 text-muted-foreground">{highlight.description}</p> : null}
                    </article>
                  ))}
                </div>
              ) : null}
              {archiveEvents.length ? (
                <details className="mt-8 border border-border bg-card p-5">
                  <summary className="cursor-pointer font-semibold">Earlier appearances ({archiveEvents.length})</summary>
                  <div className="mt-5 grid gap-6 sm:grid-cols-2">
                    {archiveEvents.map((event) => <EventCard key={event.id} event={event} href={webHref(event.eventUrl) || null} />)}
                  </div>
                </details>
              ) : null}
            </div>
          </section>
        ) : null}

        {visibleAlbums.length ? (
          <section id="albums" aria-labelledby="albums-heading" className="border-b border-border">
            <div className="mx-auto w-full max-w-6xl px-6 py-12 sm:py-16">
              <h2 id="albums-heading" className="frank-section-title">Gallery</h2>
              <div className="mt-8 grid gap-6 sm:grid-cols-2">
                {visibleAlbums.map((album) => (
                  <AlbumCard key={album.slug} album={album} inline />
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {featuredArtists.length ? (
        <section id="artists" aria-labelledby="artists-heading" className="border-b border-border">
          <div className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-24">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-3xl">
                <p className="text-sm font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Artist profiles
                </p>
                <h2 id="artists-heading" className="frank-section-title mt-3">
                  Artists
                </h2>
                <p className="mt-4 leading-7 text-muted-foreground">
                  Music, stories, live media, press materials, and direct booking information.
                </p>
              </div>
              <Link className="text-sm font-medium underline underline-offset-4" href="/artists">
                View all artists
              </Link>
            </div>

            {featuredArtists.length ? (
              <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {featuredArtists.map((artist) => (
                  <article
                    key={artist.slug}
                    className="frank-card overflow-hidden border border-border bg-card"
                  >
                    {artist.heroImage ? (
                      <Link
                        className="relative block aspect-[4/5] bg-muted"
                        href={`/artists/${artist.slug}`}
                        aria-label={`View ${artist.name} press kit`}
                      >
                        <SanityImage
                          image={artist.heroImage}
                          alt={artist.heroImage.alt || artist.name}
                          fill
                          sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
                          className="object-cover"
                        />
                      </Link>
                    ) : null}
                    <div className="p-6">
                      {artist.positioning ? (
                        <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                          {artist.positioning}
                        </p>
                      ) : null}
                      <h3 className="mt-2 text-2xl font-semibold tracking-tight">{artist.name}</h3>
                      <p className="mt-3 line-clamp-3 text-sm leading-6 text-muted-foreground">
                        {artist.shortBio}
                      </p>
                      <Link
                        className="mt-5 inline-flex text-sm font-medium underline underline-offset-4"
                        href={`/artists/${artist.slug}`}
                      >
                        View {artist.name}&apos;s EPK
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : null}
          </div>
        </section>
        ) : null}

        <section id="contact" aria-labelledby="contact-heading" className="frank-contact">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 py-16 sm:py-24 lg:grid-cols-2">
            <div>
              <p className="text-sm font-medium uppercase tracking-[0.16em] text-muted-foreground">
                Contact
              </p>
              <h2 id="contact-heading" className="frank-section-title mt-3">
                Connect with Freaky Frank
              </h2>
              <p className="mt-5 max-w-xl leading-7 text-muted-foreground">
                Bookings, event ideas, collaborations, and future chapters all start with a conversation.
              </p>
            </div>
            <address className="not-italic lg:pt-8">
              <div className="flex flex-wrap gap-3">
                {inquiryHref ? (
                  <a className="frank-action frank-action-primary" href={inquiryHref}>Email Frank</a>
                ) : null}
                {bookingHref && bookingHref !== inquiryHref ? (
                  <a className="frank-action frank-action-outline" href={bookingHref}>Booking inquiries</a>
                ) : null}
              </div>
              <Link className="frank-action frank-action-text mt-3" href="/epk">Electronic press kit</Link>
              {externalLinks.length ? (
                <ul className="mt-5 grid gap-2">
                  {externalLinks.map((link) => (
                    <li key={link.href}>
                      <a className="flex min-h-11 items-center justify-between gap-4 border-b border-border py-2 font-medium hover:underline" href={webHref(link.href)}>
                        <span>{link.label || "Visit link"}</span><span aria-hidden="true">↗</span>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </address>
          </div>
        </section>
      </main>

      <SiteFooter inquiryEmail={inquiryHref ? home?.inquiryEmail : undefined} socialLinks={externalLinks} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
    </div>
  )
}
