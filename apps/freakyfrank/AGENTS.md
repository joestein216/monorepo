<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project Rules: Next.js App Router + Embedded Sanity Studio

## Directory Structure (No `src/` Directory)
- `app/`: Next.js App Router routes and layouts.
  - `app/(studio)/studio/[[...tool]]/page.tsx`: Embedded Sanity Studio route. Keep Studio isolated from frontend root layouts/styles using route groups (e.g., `app/(site)/` vs `app/(studio)/`) so global frontend CSS does not bleed into Studio UI.
- `sanity/`: Sanity configuration, schemas, GROQ queries, and client helpers.
  - `schemaTypes/` (at the app root): Document and object schema definitions.
  - `sanity/lib/`: Sanity client, `defineLive` / `sanityFetch`, image URL builder, and queries.
- `sanity.config.ts` & `sanity.cli.ts`: Located at this project root (`apps/<project>/`).

## Next.js & React Conventions
- Follow the local docs in `node_modules/next/dist/docs/` for async request APIs (`params`, `searchParams`, `cookies`, `headers`), caching directives (`use cache`), and Server Actions.
- Default to React Server Components (RSC). Only add `"use client"` when browser APIs, hooks, or Sanity Visual Editing overlays strictly require it.
- Never import `next-sanity` Studio components into frontend RSC pages.

## Sanity CMS & TypeGen Conventions
- Define all queries using `defineQuery` from `next-sanity` so TypeGen can extract them automatically.
- Always run TypeGen after modifying schemas or `defineQuery` calls:
  - `pnpm --filter <project-name> typegen` (or `npx sanity typegen generate` inside `apps/<project>`).
- Never manually edit generated Sanity type files (e.g., `sanity.types.ts`).
- Keep environment variables prefixed with `NEXT_PUBLIC_SANITY_*` for browser-safe project ID and dataset values; keep read/write tokens strictly server-only.

## Verification Checklist
- Run `pnpm --filter <project-name> lint` and `pnpm --filter <project-name> typecheck` (or `tsc --noEmit`) before finishing a task.

## Collaboration and domain discovery
- Always pull or refresh the latest shared branch before changing code. Inspect current documents and revisions before changing content; use revision guards where available. Preserve concurrent contributions and local work.
- Use the README for product intent, existing decisions, and open questions. Treat established constraints as the baseline and design proposals as opportunities for refinement.
- Ask for concrete domain examples when they materially change a decision: audiences, booking opportunities, typical workflows, edge cases, and desired representations. Bring relevant established capabilities and promising emerging approaches to the discussion, distinguishing proven behavior from proposals.
- Keep client feedback responsive and implementation deliberate. Prefer small, coherent, reversible changes that improve security, quality, UX, cost/value, or maintenance.
- Human and agent collaborators participate through the same permission-aware content and repository workflows. Editorial work belongs in structured content; engineering work belongs in reviewed code. Expand automation when a useful manual workflow has been established.

## Content and presentation contract
- Use Sanity project `e6kdq235` and the authoritative `development` dataset. The app, embedded Studio, and CLI share `sanity/dataset.ts`. Treat published content as public and drafts as editorial work; isolate test fixtures and experimental writes from real published content.
- Keep the public homepage a useful general entry point for listening, booking, contact, events, and Frank's other work. Render interactions when their destinations and supporting content exist.
- Treat an EPK as a curated instance for a specific audience or opportunity, derived from the artist's body of work. Preserve the existing house-music presentation for Gabrielle and its established URLs when developing additional representations.
- Keep shared UI primitives reusable and presentation-specific brand tokens scoped to their own contexts. Visual identity, content selection, and layout can differ across EPKs and the public site. Seek a second concrete use case before generalizing an instance model or theme abstraction.
- Backstage is Frank's working space for promotion, discovery, and relationships. Prioritize useful real actions with existing content (share, copy, open, edit, pursue); show value even between events. Preserve a clear source and check date for opportunities. RA is authoritative for RA-listed event facts; the app provides context and preparation. Do not frame the workspace around unimplemented auto-posting or platform-status placeholders.
- Favor real content, existing media, and stable references over duplicate records. Preserve distinct drafts and media during migrations. Verify references and public delivery before retiring a previous source.

## Scope and delivery
- Identify the requested scope: implement (code/content and checks), deploy (verified target build), or deliver (usable by the intended recipient). Report each separately when the work crosses these boundaries.
- For releases, verify branch, commit, environment, build status, and intended public routes. Test navigation, contact destinations, media, and EPK access on mobile and desktop. For a client review link, verify access without the developer's authentication.
- Record completed checks, outstanding verification, and material assumptions accurately. A successful Git merge or build is evidence of that stage, not by itself proof of the visitor experience.
