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
      <SiteHeader />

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
                <Link
                  className="inline-flex min-h-11 items-center bg-[#e5ce94] px-5 py-2.5 text-sm font-semibold text-[#191a16] hover:bg-[#f5e3b9] focus-visible:outline-2 focus-visible:outline-offset-4"
                  href="/events"
                >
                  Explore events
                </Link>
                <Link
                  className="inline-flex min-h-11 items-center border border-[#d5bd84] px-5 py-2.5 text-sm font-semibold text-[#f5f0e4] hover:bg-[#34332b] focus-visible:outline-2 focus-visible:outline-offset-4"
                  href="/artists"
                >
                  Meet the artists
                </Link>
                <Link
                  className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-[#e5ce94] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4"
                  href="/electronic-press-kit"
                >
                  Electronic press kit
                </Link>
              </div>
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

        <section id="events" aria-labelledby="events-heading" className="border-b border-border">
          <div className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-24">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-sm font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Past and future
                </p>
                <h2 id="events-heading" className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
                  Events
                </h2>
              </div>
              <Link className="text-sm font-medium underline underline-offset-4" href="/events">
                View all events
              </Link>
            </div>

            <div className="mt-10 max-w-4xl">
              {featuredEvent ? <EventCard event={featuredEvent} featured /> : null}
            </div>
          </div>
        </section>

        <section id="albums" aria-labelledby="albums-heading" className="border-b border-border">
          <div className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-24">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-sm font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Curated visual records
                </p>
                <h2 id="albums-heading" className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
                  Gallery
                </h2>
              </div>
              <Link className="text-sm font-medium underline underline-offset-4" href="/albums">
                Browse albums
              </Link>
            </div>
            {featuredAlbum ? (
              <div className="mt-10">
                <AlbumCard album={featuredAlbum} featured />
              </div>
            ) : null}
          </div>
        </section>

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
              <dl className="space-y-6">
                <div>
                  <dt className="text-sm text-muted-foreground">Freaky Frank inquiries</dt>
                  <dd className="mt-1 text-lg">
                    <a className="underline underline-offset-4" href={`mailto:${home?.inquiryEmail}`}>
                      {home?.inquiryEmail}
                    </a>
                  </dd>
                </div>
                {home?.artistBookingEmail ? (
                  <div>
                    <dt className="text-sm text-muted-foreground">Freaky Frank bookings</dt>
                    <dd className="mt-1 text-lg">
                      <a className="underline underline-offset-4" href={`mailto:${home.artistBookingEmail}`}>
                        {home?.artistBookingEmail}
                      </a>
                    </dd>
                  </div>
                ) : null}
              </dl>
              {home?.socialLinks?.length ? (
                <ul className="mt-8 flex flex-wrap gap-4">
                  {home.socialLinks.map((link) => (
                    <li key={link.href}>
                      <a
                        className="text-sm font-medium underline underline-offset-4"
                        href={link.href || undefined}
                        target={link.openInNewTab ? "_blank" : undefined}
                        rel={link.openInNewTab ? "noreferrer" : undefined}
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </address>
          </div>
        </section>
      </main>

      <SiteFooter inquiryEmail={home?.inquiryEmail} socialLinks={home?.socialLinks} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
    </div>
  )
}
