import Link from "next/link"
import type { SitePhotoAlbum } from "../../../sanity/queries/site"
import { SanityImage } from "./sanity-image"

type AlbumCardProps = {
  album: SitePhotoAlbum
  featured?: boolean
  inline?: boolean
}

export function AlbumCard({ album, featured = false, inline = false }: AlbumCardProps) {
  const cover = album.coverPhoto?.image

  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card">
      {cover ? (
        <div className="relative block aspect-[4/3] bg-muted">
          <SanityImage
            image={cover}
            alt={cover.alt || album.title}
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
          Photo album
        </p>
        <h3 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          {inline ? album.title : <Link className="underline-offset-4 hover:underline" href={`/albums/${album.slug}`}>{album.title}</Link>}
        </h3>
        <p className="mt-4 max-w-2xl leading-7 text-muted-foreground">{album.summary}</p>
        {inline ? (
          album.photos?.some((entry) => entry.photo?.image) ? (
            <details className="mt-4">
              <summary className="min-h-11 cursor-pointer py-3 font-medium underline underline-offset-4">View photos</summary>
              <div className="mt-3 grid gap-3">
                {album.photos.map((entry) => entry.photo?.image ? (
                  <figure key={entry.key || entry.photo.id}>
                    <SanityImage image={entry.photo.image} alt={entry.photo.image.alt || entry.photo.title || album.title} className="h-auto w-full" sizes="(max-width: 639px) 100vw, 50vw" />
                    {entry.captionOverride ? <figcaption className="mt-1 text-sm text-muted-foreground">{entry.captionOverride}</figcaption> : null}
                  </figure>
                ) : null)}
              </div>
            </details>
          ) : null
        ) : (
          <Link className="mt-5 inline-flex text-sm font-medium underline underline-offset-4" href={`/albums/${album.slug}`}>View album</Link>
        )}
      </div>
    </article>
  )
}
