# Brand and sharing asset reference

`inventory.json` is the generated inventory: output paths, intended uses, intrinsic dimensions, formats, byte sizes, and social-image alternative text. It covers the theme favicons, fallback ICO, transparent header/footer logos, Apple icon, app icons, manifest, and social previews.

Regenerate from the monorepo root:

```sh
pnpm --filter joestein.dev brand:generate
```

Commit the outputs and inventory together. Generation is a development task; builds serve the committed images without making rendering or font-download requests. No new runtime dependency or API endpoint is required. The existing generator delegates social artwork to `scripts/generate-social-assets.mjs`, using Next's `ImageResponse` for generated cards and copying curated PNG sources verbatim; Sharp remains responsible for icon and logo rasterization and image validation.

## Sources and ownership

- `public/brand/welcome-banner.svg` (relative to the app root): the canonical editable, 3:1 brand infographic used by the shared `BrandBanner` component in the portfolio welcome and Colophon. Its composition is human → gramophone → integrate, observe, automate, create, grow → human, with the existing mantra. Maintain the Inkscape layers in this source; derive platform-specific crops separately. This curated SVG is not an output of `brand:generate`.

- `mark.svg`: supplied gramophone vector, shared by every mark/icon/card.
- `app/globals.css`: authoritative concrete semantic palette tokens. Exported artwork resolves these to colors at generation time.
- `social-cards.json`: canonical production origin, card paths, fallback metadata, static artwork copy, and image descriptions. For another project, change this configuration and source artwork/palette together.
- `social/colophon-v2.png`: curated editorial cover exported from the design master at 1200 × 630. Its `source` entry in `social-cards.json` tells the generator to validate and copy it verbatim. The portfolio card continues to use generated artwork.
- `fonts/`: bundled Instrument Serif Regular and JetBrains Mono Regular with their SIL Open Font Licenses. Sources: [Google Fonts Instrument Serif](https://github.com/google/fonts/tree/main/ofl/instrumentserif) and [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono/tree/master/fonts/ttf). These files are generator inputs; the website continues to use `next/font`. Keeping the font files avoids machine-installed-font differences or network requests during regeneration.
- Browser titles, Open Graph titles, and Twitter titles use the dedicated titles in `social-cards.json`. The published Sanity Colophon heading remains independent of its metadata title. Its subtitle supplies the description when at least 100 characters long; shorter subtitles use the dedicated social description in `social-cards.json`, meeting LinkedIn's preview recommendation without padding editorial copy. The visible subtitle stays unchanged. No schema/content migration was needed. Card artwork is intentionally curated separately and does not regenerate when Sanity text changes.

## Sharing contract

Both cards are opaque 1200 × 630 PNGs, with generous padding for preview crops. The same image serves Open Graph and X/Twitter large-summary cards; no separate theme variants are needed for an opaque preview. Metadata declares title, description, image URL, image dimensions/type/alt, site name, locale, and clean canonical URL. The article uses `article` type and Joe Stein as author; dates and social handles are omitted rather than invented.

`lib/social-metadata.ts` returns a complete metadata object for each route, because Next replaces nested Open Graph objects rather than merging individual fields. The home page's Prompt/Overview query variants share the `/` canonical. `/colophon` has its own canonical and image. Production absolute URLs are intentional on previews as well; preview environments should not become the canonical public identity.

## Release check

1. Run generation, tests, lint, typecheck, and build. Inspect both PNGs at full size and thumbnail size.
2. Deploy code and public assets together. Confirm the public `/colophon` returns its `og:*`, `twitter:*`, and canonical tags to a crawler user agent, and that both image URLs return `image/png` without authentication.
3. Use [LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/) on the deployed article URL before posting. Social platforms cache previews independently of the application. If artwork changes after publication, increment its `-v1` filename in `social-cards.json`, regenerate, and deploy the new URL; retain older files for already-cached tags.

Local verification cannot confirm a platform's cached production preview. LinkedIn's current [sharing requirements](https://www.linkedin.com/help/linkedin/answer/a521928) specify Open Graph tags and image constraints; the generated assets satisfy the documented minimum dimensions and remain well below 5 MB.
