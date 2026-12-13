# gabrielurena.dev

Independent conversational portfolio, with browser-native presentation and no biographical records, work examples, downloads, brand imagery, or editorial articles supplied.

## Setup

Create a dedicated Sanity project and empty dataset. Copy .env.example to .env.local, fill in its project ID and Viewer token, and provide a server-only Google AI key. Do not reuse another portfolio's dataset or credentials.

An optional, independently authored configuration seed lives at seed/site-settings.ndjson. It contains exactly one Site Settings document, no portfolio evidence. With the new project configured, use the Sanity CLI to import it into the empty dataset (without replacement flags):

```sh
cd apps/gabrielurena.dev
pnpm exec sanity dataset import seed/site-settings.ndjson production
```

Use /studio to author and publish new records. No other seed or import is required.

From the monorepo root:

```sh
pnpm install
pnpm --filter @repo/gabrielurena.dev dev
pnpm --filter @repo/gabrielurena.dev typegen
pnpm --filter @repo/gabrielurena.dev lint
pnpm --filter @repo/gabrielurena.dev typecheck
pnpm --filter @repo/gabrielurena.dev test
pnpm --filter @repo/gabrielurena.dev build
```

Local port: 3007. Native browser presentation retains only functional text and diagram rules. Studio retains its own styling. Prompt and Overview modes, grounded receipt selection, model fallback and bounded recovery, and editorial page rendering remain available. The notes page is linked only once published. Empty content is not evidence of experience.

No shared package extraction or custom theme yet. Before deployment, regenerate the workspace lockfile using pnpm and run the checks above. Configure a dedicated Vercel project rooted at apps/gabrielurena.dev.
