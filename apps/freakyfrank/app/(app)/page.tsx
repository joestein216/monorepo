import type { Metadata } from "next"
import Link from "next/link"

import { AlbumCard } from "../components/site/album-card"
import { EventCard } from "../components/site/event-card"
import { SanityImage } from "../components/site/sanity-image"
import { SiteHeader } from "../components/site/site-header"
import { SiteFooter } from "../components/site/site-footer"
import { getArtistBySlug, getArtistCards } from "../../sanity/queries/artists"
import { getOpenGraphImageUrl } from "../../sanity/lib/image"
import { getAlbums, getEvents, getHomePage, getSiteSettings } from "../../sanity/queries/site"

export const revalidate = 300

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

export async function generateMetadata(): Promise<Metadata> {
  const [settings, home, albums] = await Promise.all([
    getSiteSettings(),
    getHomePage(),
    getAlbums(),
  ])

  const title = home?.seo?.metaTitle?.trim() || `${settings?.siteTitle} | Artists, Events & Underground Culture`
  const description = home?.seo?.metaDescription?.trim() || settings?.siteDescription
  const featuredAlbum =
    albums.find((album) => album.slug === home?.featuredAlbumSlug) ??
    albums.find((album) => album.showOnHome === true)
  const socialImage = home?.seo?.openGraphImage ?? featuredAlbum?.coverPhoto?.image
  const socialImageUrl = getOpenGraphImageUrl(socialImage)

  return {
    title,
    description: description || undefined,
    alternates: { canonical: "/" },
    openGraph: {
      title,
      description: description || undefined,
      type: "website",
      url: "/",
      siteName: settings?.siteTitle || "DJ Freaky Frank",
      images: socialImageUrl && socialImage ? [{ url: socialImageUrl, alt: socialImage.alt || undefined }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: description || undefined,
      images: socialImageUrl ? [socialImageUrl] : undefined,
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
  const featuredEvent =
    events.find((event) => event.slug === home?.featuredEventSlug) ??
    events.find((event) => event.showOnHome === true) ??
    events[0]
  const featuredAlbum =
    albums.find((album) => album.slug === home?.featuredAlbumSlug) ??
    albums.find((album) => album.showOnHome === true) ??
    albums[0]
  const featuredArtists = artists.slice(0, 3)
  const bookingEmail = home?.artistBookingEmail || frank?.bookingEmail
  const bookingHref = emailHref(bookingEmail)
  const inquiryHref = emailHref(home?.inquiryEmail)
  const mixes = (frank?.audioEmbeds ?? []).filter((mix: { sourceUrl?: string | null }) => webHref(mix.sourceUrl))
  const externalLinks = (home?.socialLinks ?? []).filter((link) => {
    const href = webHref(link.href)
    if (!href) return false
    return !["freakyfrank.com", "www.freakyfrank.com", "djfreakyfrank.com", "www.djfreakyfrank.com"].includes(new URL(href).hostname)
  })
  const visibleEvents = featuredEvent ? [featuredEvent, ...events.filter((event) => event.slug !== featuredEvent.slug)] : []
  const visibleAlbums = featuredAlbum ? [featuredAlbum, ...albums.filter((album) => album.slug !== featuredAlbum.slug)] : []
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://www.djfreakyfrank.com/#organization",
        name: settings?.siteTitle,
        url: "https://www.djfreakyfrank.com",
        email: home?.inquiryEmail,
        sameAs: home && home.socialLinks?.length ? home.socialLinks.map((link) => link.href) : '',
      },
      {
        "@type": "WebSite",
        "@id": "https://www.djfreakyfrank.com/#website",
        url: "https://www.djfreakyfrank.com",
        name: settings?.siteTitle,
        description: settings?.siteDescription,
        publisher: { "@id": "https://www.djfreakyfrank.com/#organization" },
      },
    ],
  }

  return (
    <div className="min-h-screen bg-[#f5f2eb] text-foreground">
      <SiteHeader hasMusic={mixes.length > 0} hasEvents={visibleEvents.length > 0} hasAlbums={visibleAlbums.length > 0} />

      <main id="main-content">
        <section aria-labelledby="home-heading" className="border-b-4 border-[#b58b42] bg-[#191a16] text-[#f5f0e4]">
          <div className={`mx-auto grid w-full max-w-6xl items-center gap-10 px-6 py-12 sm:py-16 lg:gap-14 lg:py-20 ${frank?.heroImage?.src ? "lg:grid-cols-[1.2fr_0.8fr]" : ""}`}>
            <div className="min-w-0">
              <p className="font-mono text-xs font-medium uppercase tracking-[0.22em] text-[#d5bd84]">
                {home?.eyebrow}
              </p>
              <h1
                id="home-heading"
                className="mt-5 text-4xl font-black uppercase leading-none tracking-tight text-[#e5ce94] sm:text-6xl lg:text-7xl"
              >
                {home?.heading || frank?.name || "DJ Freaky Frank"}
              </h1>
              {frank?.positioning ? (
                <p className="mt-4 text-sm font-semibold uppercase tracking-widest text-[#d5bd84]">
                  {frank.positioning}
                </p>
              ) : null}
              <p className="mt-6 max-w-xl text-base leading-7 text-[#e0ded5] sm:text-lg sm:leading-8">
                {home?.introduction}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  className="inline-flex min-h-11 items-center bg-[#e5ce94] px-5 py-2.5 text-sm font-semibold text-[#191a16] hover:bg-[#f5e3b9] focus-visible:outline-2 focus-visible:outline-offset-4"
                  href={bookingHref || "#contact"}
                >
                  Book Frank
                </a>
                {mixes.length ? (
                  <Link className="inline-flex min-h-11 items-center border border-[#d5bd84] px-5 py-2.5 text-sm font-semibold text-[#f5f0e4] hover:bg-[#34332b]" href="#music">
                    Listen to mixes
                  </Link>
                ) : null}
                <Link className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-[#e5ce94] underline underline-offset-4" href="#contact">
                  Connect
                </Link>
              </div>
              <Link className="mt-4 inline-flex min-h-11 items-center text-sm text-[#e5ce94] underline underline-offset-4" href="/electronic-press-kit">
                Electronic press kit
              </Link>
            </div>
            {frank?.heroImage?.src ? (
              <div className="relative aspect-[4/5] w-full max-w-md justify-self-center overflow-hidden border border-[#b58b42]/40 bg-[#24241e]">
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
              <h2 id="music-heading" className="text-3xl font-semibold tracking-tight sm:text-5xl">Listen</h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {mixes.map((mix: { _key?: string | null; title?: string | null; sourceUrl?: string | null }) => (
                  <a key={mix._key || mix.sourceUrl} href={webHref(mix.sourceUrl)} className="flex min-h-16 items-center justify-between gap-4 border border-border bg-card p-5 font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-4">
                    <span>{mix.title || "DJ mix"}</span>
                    <span className="shrink-0 text-sm underline underline-offset-4">Listen ↗</span>
                  </a>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {visibleEvents.length ? (
          <section id="events" aria-labelledby="events-heading" className="border-b border-border">
            <div className="mx-auto w-full max-w-6xl px-6 py-12 sm:py-16">
              <h2 id="events-heading" className="text-3xl font-semibold tracking-tight sm:text-5xl">Events</h2>
              <div className="mt-8 grid gap-6 sm:grid-cols-2">
                {visibleEvents.map((event) => (
                  <EventCard key={event.slug} event={event} href={webHref(event.eventUrl) || null} />
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {visibleAlbums.length ? (
          <section id="albums" aria-labelledby="albums-heading" className="border-b border-border">
            <div className="mx-auto w-full max-w-6xl px-6 py-12 sm:py-16">
              <h2 id="albums-heading" className="text-3xl font-semibold tracking-tight sm:text-5xl">Gallery</h2>
              <div className="mt-8 grid gap-6 sm:grid-cols-2">
                {visibleAlbums.map((album) => (
                  <AlbumCard key={album.slug} album={album} inline />
                ))}
              </div>
            </div>
          </section>
        ) : null}

        <section id="artists" aria-labelledby="artists-heading" className="border-b border-border">
          <div className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-24">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-3xl">
                <p className="text-sm font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Artist profiles
                </p>
                <h2 id="artists-heading" className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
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
                    className="overflow-hidden rounded-2xl border border-border bg-card"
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

        <section id="contact" aria-labelledby="contact-heading">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 py-16 sm:py-24 lg:grid-cols-2">
            <div>
              <p className="text-sm font-medium uppercase tracking-[0.16em] text-muted-foreground">
                Contact
              </p>
              <h2 id="contact-heading" className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
                Connect with Freaky Frank
              </h2>
              <p className="mt-5 max-w-xl leading-7 text-muted-foreground">
                Event ideas, collaborations, artist inquiries, and future chapters all start with a conversation.
              </p>
            </div>
            <address className="not-italic lg:pt-8">
              <div className="flex flex-wrap gap-3">
                {inquiryHref ? (
                  <a className="inline-flex min-h-11 items-center bg-primary px-5 py-3 font-medium text-primary-foreground" href={inquiryHref}>Email Frank</a>
                ) : null}
                {bookingHref && bookingHref !== inquiryHref ? (
                  <a className="inline-flex min-h-11 items-center border border-border px-5 py-3 font-medium" href={bookingHref}>Booking inquiries</a>
                ) : null}
              </div>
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
