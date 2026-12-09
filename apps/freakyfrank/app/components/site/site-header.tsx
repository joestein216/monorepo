import Link from "next/link"
import { SanityImage } from "./sanity-image"
import type { SanityImageValue } from "../../../sanity/queries/image"

export function SiteHeader({ hasMusic = false, hasEvents = false, hasAlbums = false, hasVideos = false, hasRecords = false, hasArtists = true, wordmark }: { hasMusic?: boolean; hasEvents?: boolean; hasAlbums?: boolean; hasVideos?: boolean; hasRecords?: boolean; hasArtists?: boolean; wordmark?: SanityImageValue | null } = {}) {
  return (
    <>
      <a
        className="sr-only fixed left-4 top-4 z-50 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only"
        href="#main-content"
      >
        Skip to main content
      </a>
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <Link className="frank-brand inline-flex min-h-11 items-center text-sm font-semibold tracking-wide" href="/" aria-label="Freaky Frank home">
            {wordmark?.src ? (
              <SanityImage image={wordmark} alt="Freaky Frank" width={180} height={77} sizes="180px" className="frank-wordmark h-auto w-36 sm:w-44" />
            ) : <span>Freaky Frank</span>}
          </Link>
          <nav aria-label="Primary navigation">
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
              {hasMusic ? <li><Link className="transition-colors hover:text-foreground" href="/#music">Listen</Link></li> : null}
              {hasVideos ? <li><Link className="transition-colors hover:text-foreground" href="/#video">Live sets</Link></li> : null}
              {hasEvents ? <li><Link className="transition-colors hover:text-foreground" href="/#events">Events</Link></li> : null}
              {hasAlbums ? <li><Link className="transition-colors hover:text-foreground" href="/#albums">Gallery</Link></li> : null}
              {hasRecords ? <li><Link className="transition-colors hover:text-foreground" href="/#records">Records</Link></li> : null}
              {hasArtists ? (
                <li><Link className="transition-colors hover:text-foreground" href="/artists">Artists</Link></li>
              ) : null}
              <li>
                <Link className="transition-colors hover:text-foreground" href="/#contact">
                  Contact
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>
    </>
  )
}
