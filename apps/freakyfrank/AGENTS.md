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

## Conversational maintenance and editorial scope

- Frank can bring his preferred agent; do not depend on a particular model, chat history, or developer account. Read this README, these rules, and the current code/content before acting. Work only with the collaborator's authorized access; never request shared credentials or bypass permissions.
- Translate the request into the smallest intended editorial scope: **main site**, **existing house EPK** (both established EPK URLs), **shared artist material**, **Backstage**, or **engineering/presentation**. Explain any cross-surface effects before changing shared fields. A general request to improve the site is not permission to rewrite an already shared EPK.
- Follow actual query and component dependencies, not document names alone. Today the main site, artist detail, EPK, and Backstage consume overlapping artist data. The artist detail route currently reuses the EPK component under a different layout. A route group separates styles, not content. Do not claim independent editorial selections are implemented when they are not.
- Prefer a scoped content change over code for routine maintenance; preserve array keys, references, existing drafts, and unrelated selections. If the desired isolation is not possible with today's model, explain the coupling and propose the smallest engineering change. Never silently duplicate an artist document or reorder shared media to simulate an audience-specific selection.
- Preserve the house EPK's intended audience, copy, selected material, order, established URLs, and visual identity unless Frank explicitly requests changes to it. Shared factual corrections can propagate; audience-specific choices require independent editorial controls. When introducing those controls, migrate from the current representation without losing existing material and verify both surfaces before release.
- Interpret natural language in context. Resolve ordinary low-risk details using current content and established conventions; ask one focused question only when the choice materially affects another representation, a booking commitment, publication, or a destructive/irreversible change. Preview substantial editorial changes; publish only within the user's expressed intent and access.
- Return a concise receipt in domain language: what changed, where, what remained unchanged, and the actual review/public link if verified. State any coupling, blocked action, or unverified outcome. See the README's conversational maintenance examples.

## Scope and delivery
- Identify the requested scope: implement (code/content and checks), deploy (verified target build), or deliver (usable by the intended recipient). Report each separately when the work crosses these boundaries.
- For releases, verify branch, commit, environment, build status, and intended public routes. Test navigation, contact destinations, media, and EPK access on mobile and desktop. For a client review link, verify access without the developer's authentication.
- Record completed checks, outstanding verification, and material assumptions accurately. A successful Git merge or build is evidence of that stage, not by itself proof of the visitor experience.
