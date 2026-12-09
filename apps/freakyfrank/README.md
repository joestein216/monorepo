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

Music and contact actions use existing content and destinations. Events with external destinations link to them; otherwise their details remain readable on the homepage. Albums can expand inline when content exists. Standalone event and album detail routes are not currently implemented. The artist-detail route reuses the EPK component under the public layout; verify its dedicated styling before extending it.

### Backstage pilot (December 9, 2026)

Backstage is a port of the existing Tasty Techno Studio tool, adapted to this project's own authoritative dataset. It uses the authenticated Studio client and Sanity permissions for focus mutations; only editors and administrators can open the tool. The shared focus singleton is created lazily. Backstage helps Frank promote his work, find rooms that fit his sound, and pursue real connections. Promotion makes published event details, artwork, website, house EPK, mixes, press assets, and social profiles available to open or copy even when there are no upcoming dates. The RA history is a secondary reference. Research and Engage present sourced opportunities with actionable next steps, and shared focus keeps a chosen priority close. The product is a practical artist workspace, not a substitute for an automated posting pipeline. RA is the source of truth for RA-listed events; recent links come from Frank's event records, and non-RA events are supported. Research and Engage are sourced editorial snapshots with their original check dates. No external submissions, credential sharing, or cross-project writes. These documents are stored in the public dataset; keep sensitive operational information out of them.

The first port intentionally stays app-local. Revisit shared extraction after client feedback. The temporary local Backstage result contract is copied from the source application's generated query type; run the destination TypeGen and replace the local contract with the regenerated query result when a workspace checkout is available.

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
