# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex, Cursor, Copilot…) **and** humans working in
this repository. Read this file completely before changing anything. App-specific rules live in
[`apps/sample/AGENTS.md`](apps/sample/AGENTS.md); background and rationale in [`docs/`](docs/README.md).

## 0. Working agreement

1. **Say it before you do it.** If a request is technically wrong, risky, conflicts with a rule in
   this file, or there is a clearly better way — say so **before** writing code, explain why in one
   or two sentences, and propose the alternative. Never silently comply with something broken and
   never silently deviate from what was asked.
2. **Don't invent APIs.** Every dependency here is newer than most training data (Next.js 16,
   React 19.3, TypeScript 7, Tailwind 4, TanStack Query 5, zod 4, nuqs 2, next-intl 4,
   MSW 3, Oxlint). Read the installed version: types in `node_modules/<pkg>`, Next.js docs in
   `node_modules/next/dist/docs/`, Turborepo docs in the installed `turbo` package (see the block
   at the end of this file). If you can't verify an API, say so.
3. **Copy the closest existing pattern.** `apps/sample` uses every package and feature (§6);
   `features/users` (read) and `features/tasks` (CRUD) are the reference features. Match their
   names, folders, comments and size.
4. **Keep it simple.** Small readable functions, no clever abstractions, no new dependency or new
   pattern without asking first.
5. **Cover the whole request.** Re-read the request before finishing; list anything you didn't do
   and why. Never leave a TODO without saying so.
6. **Ask, don't hunt.** When the request leaves the scope or the place open, ask one or two short,
   concrete questions instead of searching the whole repository "just in case".
7. **Announce heavy changes.** Before changing a flow (auth, data fetching, routing, caching), a
   package API, the folder structure, dependencies, or many files at once, describe what changes
   and why, and wait for a yes.
8. **Done means green.** `bun run check` passes (lint + format + typecheck + unit tests). For app
   changes also `bun run build`, and `bun run test:e2e` when a user flow changed.

## 1. Stack

Turborepo 2 + Bun 1.4 · Next.js 16 (App Router, React 19.3, Cache Components) · TypeScript 7 ·
shadcn/ui (Base UI) + Tailwind 4 · zod 4 · TanStack Query 5 · nuqs · next-intl (`en`/`fa`, RTL) ·
Redis · MSW · Oxlint/Oxfmt · Playwright. Details and versions: `docs/architecture.md`.

## 2. Commands (repo root)

| Command                               | What it does                                                                           |
| ------------------------------------- | -------------------------------------------------------------------------------------- |
| `bun run setup`                       | Toolchain check, install, create `apps/sample/.env.local`, Playwright browser          |
| `bun run dev`                         | All apps in dev mode (sample → http://localhost:3000, demo login `admin` / `admin123`) |
| `bun run check`                       | lint + format check + typecheck + unit tests (what pre-push runs)                      |
| `bun run build`                       | Production build (turbo-cached)                                                        |
| `bun run test:e2e`                    | Builds, then Playwright against `next start` with the mocked API                       |
| `bun run lint:fix` / `bun run format` | Auto-fix lint issues / format everything                                               |
| `bun run docker:up`                   | Production stack (admin + Redis) with docker compose                                   |
| `bun run docker:image [app]`          | Build one app's image for a Linux server (`linux/amd64`) → `docker-images/*.tar.gz`    |
| `bun run doctor` / `bun run clean`    | Verify toolchain / remove build outputs and node_modules                               |

Add a dependency to one workspace: `bun add <pkg> --cwd apps/sample` (pin exact versions). Never
use npm/yarn/pnpm here (the root `devEngines` pins Bun).

## 3. Repository layout

```
apps/sample/             Next.js sample app: every package and feature in use — see apps/sample/AGENTS.md
apps/golden_pen/         Golden Pen: Persian-only admin panel: phone-number auth (password, OTP, register), lean copy of sample — see apps/golden_pen/AGENTS.md
apps/shokolet/           Persian chocolate gift-box builder with a live 3D preview (R3F + GSAP) — see apps/shokolet/AGENTS.md
apps/online-shop-tools-front/  Online Shop Tools front: public landing + the Persian-only admin backoffice, phone-OTP auth — lean copy of sample/golden_pen — see its AGENTS.md
apps/online-shop-tools-api/    Standalone NestJS backend for the admin panel above: own pnpm lockfile, excluded from this Bun workspace and from lint/format — see its AGENTS.md and README.md
packages/http/           HttpClient (fetch inside): data or ApiError out, zod-validated responses
packages/query/          React Query layer: QueryClient (retry, toasts), error reporter, typed `ApiError`
packages/access/         Role-based access: grants, permission/role checks, route rules, <Can>
packages/chat/           Headless chat: transport contract (WebSocket/REST), store, timeline, virtual scroll
packages/table/          Headless server-side tables: nuqs URL contract, useTableState, types
packages/hooks/          Generic React hooks (debounce, interval, local storage, media query…)
packages/jalali/         Gregorian ↔ Jalali dates (no deps): convert, date math, format/parse
packages/redis/          Server-only Redis helpers: client, remember (cache-aside), rateLimit
packages/ui/             Design system: shadcn components, Tailwind tokens, cn(), UI hooks
packages/oxlint-plugin/  Project lint rules (`project/*`) + their tests
packages/typescript-config/  Shared tsconfig presets
scripts/                 setup, doctor, clean, git hooks, Claude hooks, PWA icon generator
docs/                    Architecture & decisions (start at docs/README.md)
.claude/                 Claude Code: settings + hooks, path rules, skills, subagents
```

**Packages are app-agnostic.** They never import from `apps/*` and never read env, routes or
i18n; the app binds them (HTTP instances in `src/lib/http` + `src/server/http`,
`getRedis()` in `src/server/redis`).
They are Just-in-Time packages: `exports` point at the TypeScript source and the app transpiles
them (`transpilePackages` in `next.config.ts`). New shared code → `packages/<name>/` with
`package.json` (`exports`, `typecheck`/`test` scripts), `tsconfig.json`, `AGENTS.md`; add it to the
app's dependencies (`workspace:*`), to `transpilePackages`, as a commit scope and to §6.

## 4. Golden rules

Most rules are enforced by Oxlint (`oxlint.config.ts`) — a lint error is a rule violation, not a
nuisance: fix the code, don't disable the rule. Disabling needs a comment with a real reason.

| #   | Rule                                                                                                                                                                                                                                                 | Enforced by                                                         |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| 1   | Paths only from `ROUTES` (`src/config/routes.ts`); navigate with `Link`/`useAppRouter`/`redirect` from `@/i18n/navigation`                                                                                                                           | `project/no-hardcoded-routes`, `no-restricted-imports`              |
| 2   | Query/mutation keys are declared once, in the feature's `features/<f>/<f>.api.ts` (`usersKeys`); elsewhere only reference them                                                                                                                       | `project/no-inline-query-keys`                                      |
| 3   | Server data only through `<f>.api.ts`: ready hooks (`useXListQuery(params)`, `useCreateXMutation()`) written with `useApiQuery`/`useApiMutation` (`@/lib/query/api-hooks`; they own client, invalidation, toasts); responses validated with `schema` | review                                                              |
| 4   | Conditional/composed class names only with `cn()` from `@repo/ui/lib/utils`                                                                                                                                                                          | `project/cn-for-conditional-classes`                                |
| 5   | **No logic in views.** Components render; state, effects, fetching, mapping and validation live in hooks/services                                                                                                                                    | `project/no-logic-in-views`                                         |
| 6   | Server code stays on the server: `src/server/**` and `features/*/server/**` start with `import "server-only"`; client files never import them (Server Actions in `*.actions.ts` are the exception)                                                   | `project/require-server-only`, `project/no-server-import-in-client` |
| 7   | Env vars only via `env` from `src/env.ts` (`server`/`client` objects), validated by zod — a missing key fails the build/boot                                                                                                                         | `project/no-process-env`                                            |
| 8   | Tokens never reach the browser: httpOnly cookies, browser calls only the BFF (`/api/auth/*`, `/api/proxy/*`)                                                                                                                                         | architecture + review                                               |
| 9   | HTTP only through `HttpClient` instances (fetch inside; data or `ApiError` out): `src/lib/http` (browser → BFF) and `src/server/http` (server → upstream)                                                                                            | `no-restricted-imports` (`HttpClient`)                              |
| 10  | Every user-facing string in `messages/en.json` **and** `messages/fa.json` (same keys); layouts must work in RTL (logical classes `ms-*`, `ps-*`, `start-*`)                                                                                          | review                                                              |
| 11  | File names kebab-case; one component/hook per file; named exports (default only where Next requires it)                                                                                                                                              | `unicorn/filename-case`                                             |
| 12  | Conventional Commits: `type(scope): subject` (`feat(sample): add user page`)                                                                                                                                                                         | commitlint (commit-msg hook)                                        |

## 5. Git workflow

- Hooks (Husky): **pre-commit** lint-staged (oxlint --fix + oxfmt on staged files) · **commit-msg**
  commitlint · **pre-push** `bun run check`, plus `bun run build` and e2e when pushing to `main`.
- Scopes: `sample`, `shokolet`, `golden_pen`, `access`, `chat`, `http`, `query`, `table`, `hooks`, `jalali`, `redis`,
  `ui`, `oxlint-plugin`, `typescript-config`, `deps`, `docker`, `ci`, `docs`, `tooling`, `ai`.
- Never bypass hooks (`--no-verify`) or force-push shared branches.

## 6. Samples

`apps/sample` is the living example of everything here — read it before writing similar code.
Anything new (a package, an export, a cross-cutting feature like `modal`) ships with a working
example page, listed in `apps/sample/src/config/examples.ts`. `bun run check` fails otherwise
(`scripts/check-examples.ts`; pure plumbing exports go in its `PLUMBING` list with a reason).

<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->
