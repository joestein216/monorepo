# Freaky Frank

[Public website](https://freakyfrank.com) · [Electronic press kit](https://freakyfrank.com/epk) · [Content Studio](https://freakyfrank.com/studio)

## Purpose

Freaky Frank's independent online home connects visitors to his music, booking, events, collaborators, record store, and direct contact channels. Its value is a useful destination that Frank can share and maintain without recreating the same information across websites.

The public homepage is the general-purpose entry point. An electronic press kit (EPK) is a curated representation for a particular opportunity, comparable to an instance of a tailored résumé. The existing house-music EPK was prepared for Gabrielle; its selection and visual treatment are intentional. Different audiences may call for different mixes, photographs, biography excerpts, press materials, or visual identities drawn from the same body of work.

## Architecture

- Next.js App Router, React, TypeScript, Tailwind, and shared `@repo/ui` primitives.
- Sanity owns structured editorial content and media. The application owns presentation and interaction.
- The public homepage has its own scoped brand treatment in `app/(app)/brand.css`. The EPK has dedicated styling in `app/(epk)/globals.css`. Shared engineering conventions support distinct expressions.
- The embedded Studio uses its own route group to isolate its styles.
- `/epk` and `/electronic-press-kit` are aliases sharing one page implementation and metadata, with `/electronic-press-kit` as the canonical and Open Graph URL. Both retain the isolated EPK layout. Media card types derive from the generated artist query result; reader navigation derives neighboring links from one ordered section list. The kit stays a brief, curated presentation for promoters and organizers, distinct from the artist homepage; PDF export remains an unimplemented idea.

### Content dataset

Sanity project: `e6kdq235`. The authoritative dataset is `development`, shared by all environments, the embedded Studio, the content client, image builder, and CLI through `sanity/dataset.ts`. The dataset name is historical, not a signal that its content is disposable. The legacy `NEXT_PUBLIC_SANITY_DATASET` setting no longer selects the dataset in this app.

On December 9, 2026, content from `live` was reconciled into `development`: 11 missing assets copied (five required new asset references), the newer artist content and press materials incorporated, existing mix artwork and the older full-set video retained, both published event records retained, the Discogs store migrated, and the unpublished event and homepage draft preserved. The published homepage references Into: Haven. All published content references were checked for missing targets after reconciliation.

The original homepage draft contains a pre-existing unresolved weak reference to an event. Review that draft before publication. The older event status values may also require editorial review against their dates.

The `live` dataset is a legacy rollback source, not an active editing destination. It remains intact until the public website, EPK, and Studio have been checked against the new dataset. PR #54 merged the dataset selection; Vercel reported a successful deployment. Independent browser-level verification remains outstanding. Review any remaining consumers before eventual removal.

### Current routes and capabilities

| Surface | Role |
| --- | --- |
| `/` | Public homepage: listening links, booking, contact, and available event/gallery content |
| `/epk`, `/electronic-press-kit` | Existing specialized press kit |
| `/artists`, `/artists/[slug]` | Artist index and artist presentation |
| `/studio` | Authenticated content management |
| `/studio/backstage` | Editor/admin workspace: Promote, Research, Engage |

The homepage leads with Frank's identity and music, then live footage, upcoming and recent appearances, the existing Discogs store, archives, and contact. Mix descriptions, artist genres, and performance footage come from published artist material without modifying shared selections. Hosted Sanity videos use native on-demand playback; external videos link out rather than loading arbitrary embeds. Event presentation respects the homepage visibility flag (or explicit feature selection), distinguishes future/current, past, unconfirmed, and cancelled appearances, and uses New York dates for date-only listings. Recent appearances are newest-first; earlier appearances remain accessible in a collapsed archive. The artist roster appears only when another artist is published for the index. Archive stories and albums can grow as Frank supplies real material. No separate EPK curation model is introduced by this homepage update.

Music and contact actions use existing content and destinations. Events with external destinations link to them; otherwise their details remain readable on the homepage. Albums can expand inline when content exists. Standalone event and album detail routes are not currently implemented. The artist-detail route reuses the EPK component under the public layout; verify its dedicated styling before extending it.

### Backstage pilot (December 9, 2026)

**December 11 publicity landing:** Frank’s personal artist workspace leads with equal-weight, dated publicity receipts and an Up Next area. This is distinct from Tasty Techno’s street-team workspace; no larger operational team is assumed. Organizer credits are attributed to verified listings and the Tasty Techno RA promoter profile, not inferred from event titles. Past listing links remain visible independently of upcoming-event filtering. Submit an event opens Studio creation; the existing published event preparation and focus controls remain available. Venue research and open-deck opportunities are secondary, not an automatic fallback. Cross-platform publishing, destination receipts, feedback, and analytics are next workflow directions, not connected capabilities. Frank can contribute event details directly or with his preferred authorized agent. The two project datasets and permissions remain separate.

Backstage is a port of the existing Tasty Techno Studio tool, adapted to this project's own authoritative dataset. It uses the authenticated Studio client and Sanity permissions for focus mutations; only editors and administrators can open the tool. The shared focus singleton is created lazily. Backstage helps Frank promote his work, find rooms that fit his sound, and pursue real connections. Promotion makes published event details, artwork, website, house EPK, mixes, press assets, and social profiles available to open or copy even when there are no upcoming dates. The RA history is a secondary reference. Research and Engage present sourced opportunities with actionable next steps, and shared focus keeps a chosen priority close. The product is a practical artist workspace, not a substitute for an automated posting pipeline. RA is the source of truth for RA-listed events; recent links come from Frank's event records, and non-RA events are supported. Research and Engage are sourced editorial snapshots with their original check dates. No external submissions, credential sharing, or cross-project writes. These documents are stored in the public dataset; keep sensitive operational information out of them.

The first port intentionally stays app-local. Revisit shared extraction after client feedback. The temporary local Backstage result contract is copied from the source application's generated query type; run the destination TypeGen and replace the local contract with the regenerated query result when a workspace checkout is available.

### Conversational maintenance

**One artist. Many representations.** Frank owns the editorial intent. His preferred agent can work from this repository's instructions and authorized Sanity access without inheriting anyone else's conversation. The goal is to express an outcome rather than a field name or implementation.

| When Frank says… | Intended scope and response |
| --- | --- |
| “Make the homepage intro more about vinyl.” | Main site: edit the Home Page introduction; leave EPK biography and media alone. |
| “Feature this Friday's event on the site.” | Main site: reconcile event facts against its source (RA for RA listings), then select the Home Page featured event. A new/changed event record may also appear in other surfaces; explain that before publishing. |
| “Add this mix to my collection, but don't change the house EPK.” | Shared artist material, with an explicit EPK exclusion. Inspect consumers and preserve the current selection. The current first-two-media logic is not a general independent curation model; if isolation cannot be guaranteed, propose an editorial control before publishing. |
| “Put the second mix first in the house EPK.” | Existing house EPK only. Today its order comes from the shared artist array; do not reorder that array if it would affect the main site or Backstage. Explain the coupling and propose a scoped selection. |
| “Make the press kit more appealing to a techno promoter.” | Clarify whether this is a revision of the house kit or a new representation; preserve the existing house kit by default. New independent instances are not yet implemented. |
| “Find a room that fits my sound.” | Backstage research: identify sourced opportunities, show check dates and practical next steps; no automated outreach or submissions. |
| “Make the artist page look like the rest of the site.” | Engineering/presentation: inspect the public artist route and its style dependencies, preserve the dedicated EPK experience, and verify both routes. |

#### Current editorial dependency map

- **Home Page** (`homePage`): its own introduction, featured event/album, contact fields, social links, and SEO. The homepage also reads site settings, events/albums, artist cards, and Frank's artist document. Some artist fields and media are shared, not homepage-only overrides.
- **Artist** (`artistPage`, slug `freaky-frank`, titled Artist EPK in Studio): identity, biography, images, media arrays, booking details, press assets, and SEO. The public artist cards use its positioning, short bio, and hero image. Backstage reads its audio, links, and press assets.
- **House EPK**: `/epk` and `/electronic-press-kit` both use `getArtistBySlug("freaky-frank")` and `ArtistEpk`. The current component renders the first two audio embeds and videos in shared array order; event data is queried from event documents referencing the artist. The EPK shows at most two dated, non-cancelled events: nearest upcoming first, then most recent past appearances to fill any remaining space. Dates determine order rather than manually maintained status labels; date-only listings use the New York calendar day. Event cards share one responsive grid without images or past/upcoming headings. This selection also applies to the public artist detail route, which reuses the component; the homepage event selection is independent. There is no separate EPK document or pinned snapshot today.
- **Public artist detail**: `/artists/[slug]` also renders `ArtistEpk`, but under the public route group's stylesheet. The observed unstyled-looking Frank artist page is consistent with this mismatch; the fix should preserve the EPK layout or give the artist page its own intentional presentation, not import EPK global CSS across the entire main site.
- **Events and albums**: shared records, with homepage feature selection and independent RA provenance for RA-listed events. Changes to event facts can reach multiple surfaces.
- **Backstage**: operational focus and sourced opportunities are independent of the visitor-facing editorial selection. Its promotion tools reference published material.

#### Editorial contract to evolve

Shared facts and source assets are reusable. Selection, ordering, audience-specific copy, and presentation belong to the representation that uses them. An explicit inclusion or exclusion should be enforceable, not an agent convention alone. The current shared document and first-two rendering are a starting point; do not mistake them for that target contract. A minimal next implementation should preserve the existing house EPK's selections, establish explicit stable-key selections for independently curated material, and validate that changing the homepage or adding shared material does not alter an unrelated kit. Decide the exact schema and URL approach against a real use case; avoid duplicating the underlying artist or inventing a general theme system prematurely.

After a change, report the affected surface, preserved surfaces, publication status, and verified link. If a request needs a new capability rather than an edit, explain that distinction in plain language. Frank should not have to know GROQ, route groups, or array keys to state his intent.

## Direction and open decisions

The next meaningful domain example is a second EPK for a different booking opportunity, curated from Frank's existing artist content while preserving the Gabrielle instance. The eventual instance schema, URL strategy, content-selection mechanism, and theme contract are open to refinement based on that real use case. Multiple EPK instances are a product direction, not yet a delivered capability.

Frank may use his preferred agent to collaborate through authenticated Sanity and repository access. Begin with a useful editorial workflow, then extend toward agent-assisted curation or engineering where it reduces work. Access and end-to-end agent operation still need to be configured and proven. Manual curation is a valid first delivery; automation is progressive enhancement.

Keep branding flexible. The current public charcoal, cream, and gold palette is a starting point, not a requirement for other presentations. Reconcile any earlier local branding work with current source before replacing it. New themes, shared components, or CMS controls should earn their place through concrete needs.

## Local development

From the monorepo root:

```bash
pnpm --filter @repo/freakyfrank dev
pnpm --filter @repo/freakyfrank lint
pnpm --filter @repo/freakyfrank typecheck
pnpm --filter @repo/freakyfrank build
```

Open http://localhost:3005. Configure the existing Sanity project ID, read token, and Studio URL through the environment. Keep secrets out of the repository. Run `pnpm --filter @repo/freakyfrank typegen` after changing schema or queries.

## Collaboration and delivery

Always pull before changing. Work from the latest shared baseline and preserve concurrent contributions. Keep changes focused, use previews when they provide useful review, and release deliberately.

Distinguish implementation, deployment, and delivery. The public URL is the deliverable when releasing a public change; a preview review requires a verified link the recipient can open. See [AGENTS.md](AGENTS.md) for engineering conventions, domain discovery, and verification expectations.

### Pull the Latest (Resident Advisor trial)

Backstage editors/admins can save a public RA artist, promoter, or individual event URL and click **Pull the Latest**. For artist sources, explicitly select the corresponding local artist; promoter sources do not imply artist participation or ownership. The endpoint verifies the caller's Sanity project membership using their Studio token before making a public RA request. Cookie-only Studio sessions without a transferable token report an authentication limitation without contacting RA. No server write token or RA login is used.

The shared `@repo/event-import` reader accepts explicit JSON-LD event facts and follows at most five event links without retries, redirects, pagination, private API calls, or challenge recovery. Profile imports require an explicit performer/organizer URL relationship in structured data; unsupported listings are skipped rather than matched by name. A single-event source can be used to review a listing individually. HTTP blocks are shown as errors, not as “no new events.” Direct RA reads from the development terminal returned Cloudflare HTTP 403; successful live-profile parsing and the editor's authentication mode still require testing in the actual app. This is a public-page import attempt, not a reproduction of an independently verified previous agent retrieval mechanism.

New events are reviewable drafts with canonical RA event URLs and generated Sanity IDs. Both published events and drafts are checked by RA event ID, including pre-existing event URLs with tracking parameters. A board revision guard makes each create batch atomic against concurrent pulls. Existing events are never updated or published. Drafts start with “To be announced” and are not selected for the homepage; review dates, status, summary, lineup, organizer attribution, and artwork before publication. Missing source facts stay absent. Artwork is not downloaded. Times without explicit offsets are not interpreted; calendar-only dates remain calendar dates. This trial adds no scheduling or broader date-policy changes. Re-running refreshes discovery only; it is not a synchronization service.
