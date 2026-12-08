# monorepo

A collection of independently evolving web applications built on a shared engineering foundation. The repository is both a working codebase for real products and a place to develop reusable approaches to application architecture, structured content, and AI-assisted software engineering.

The common stack is Next.js App Router, React, TypeScript, Tailwind CSS, Sanity, Supabase, pnpm, and Turborepo, with Vercel for application deployments. Each application owns its product experience, domain logic, and content model. Shared packages provide infrastructure and reusable components without requiring every application to adopt the same architecture.

## Direction for agents

The repository is designed to be worked on collaboratively by engineers and coding agents. The objective is not simply to generate code faster, but to make the codebase easier to understand, extend, and verify.

- Start with the root [AGENTS.md](./AGENTS.md), then read the application-specific instructions before making changes.
- Keep work scoped to the requested workspace. Consult the installed framework documentation rather than assuming familiar APIs and conventions still apply.
- Respect application boundaries, typed interfaces, and content ownership. Regenerate derived types rather than editing them by hand.
- Verify changes using the relevant application's checks and tests. Keep documentation aligned with implemented behavior and distinguish future plans from delivered capabilities.

Agents assist with discovery, implementation, testing, and documentation. The engineer remains responsible for security, quality, user experience, cost and value, and long-term maintainability.

## Notable applications

| Application | Focus |
| --- | --- |
| [joestein.dev](./apps/joestein.dev) | Conversational engineering portfolio using structured Sanity content, Gemini, and the Vercel AI SDK. Model-selected evidence is validated and rendered through deterministic components. [Live site](https://joestein.dev) · [Engineering case study](https://joestein.dev/colophon) · [Technical README](./apps/joestein.dev/README.md) |
| [Archtypica](./apps/archtypica) | Record storefront with Sanity-managed content, Supabase-backed infrastructure, Stripe integration, and client-side cart state. |
| [Tasty Techno](./apps/tastytechno) | Artists, events, photography, and an evolving editorial publishing workspace. [Technical README](./apps/tastytechno/README.md) · [Publishing decisions](./apps/tastytechno/docs/publishing-decisions.md) |
| [Luff Photo](./apps/luffphoto) | Photography site workspace with an embedded Sanity Studio and shared application infrastructure. |
| [Freaky Frank](./apps/freakyfrank) | Artist site workspace and electronic press kit project. |

## Shared foundation

| Location | Responsibility |
| --- | --- |
| [packages/ui](./packages/ui) | Shared React components, styles, and UI utilities. |
| [packages/database](./packages/database) | Supabase client infrastructure and generated database types. |
| [packages/sanity-config](./packages/sanity-config) | Reusable Sanity configuration and schemas. |
| [supabase](./supabase) | Declarative database schemas, migrations, and database workflow. |
| [docs/deployment-environments.md](./docs/deployment-environments.md) | Baseline environment and deployment conventions; application-specific decisions take precedence. |

## Working in the repository

Node.js 22 or newer is required. Use pnpm exclusively and run application commands from the workspace root.

```sh
pnpm install
pnpm --filter joestein.dev dev
pnpm --filter joestein.dev lint
pnpm --filter joestein.dev typecheck
pnpm --filter joestein.dev test
```

Turborepo coordinates workspace tasks. Prefer targeted commands for application work, and consult the relevant application's README for environment configuration, supported commands, and verification requirements. Keep credentials in local environment files or deployment configuration, never in source control.

---

Designed and engineered by [joestein.dev](https://joestein.dev).
