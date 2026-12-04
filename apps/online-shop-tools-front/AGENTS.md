# apps/online-shop-tools-front — AGENTS.md

Online Shop Tools' public site: the landing page at `/` plus, behind the login, the admin
backoffice — a lean copy of `apps/sample`/`apps/golden_pen` (same structure, rules and tooling)
with phone-OTP auth against `apps/online-shop-tools-api` (a separate NestJS app at the repo root,
excluded from this Bun workspace — see its own AGENTS.md). **Copy patterns from `apps/sample`**
(names, folders, comments); repository rules: [`../../AGENTS.md`](../../AGENTS.md), app
conventions: [`../sample/AGENTS.md`](../sample/AGENTS.md). No PWA, Redis, chat or access control
(yet — single role, `admin`, may sign in at all). Dev/start port **3003**.

**Persian only** (RTL, `messages/fa.json`): one locale, no URL prefix (`/users`; next-intl
rewrites to `[locale]` internally), no language switcher. Don't add English strings.

## Data layer

Same as `apps/sample` (rule `data-fetching.md`): one `features/<f>/<f>.api.ts` per feature with
endpoint, backend schemas + mapping, hierarchical keys, and **ready hooks** —
`useApiQuery`/`useApiMutation` (`@/lib/query/api-hooks`) with `invalidates` and `silent`; callers
add UI callbacks with `mutate(vars, { onSuccess })`. Tables: `toTableController` +
`<DataTableView>` (rows + pagination; the toolbar stays outside, its own `<Suspense>`). A plain,
non-paginated list (credit packages, there are only ever a few) uses the shadcn `<Table>`
primitive directly instead — no `@repo/table` machinery.

**No MSW mocks, no e2e tests yet.** golden_pen's `src/mocks` and `e2e/` were not carried over: this
app only has an `API_BASE_URL` for the real backend, and `bun test` covers the pure logic (schemas,
search-params, nav/breadcrumb helpers). Ask before adding either — mocking every endpoint of every
feature below is a project of its own.

## The backend's response envelope

**Every** `online-shop-tools-api` response is wrapped `{ statusCode, data, timestamp }`
(`ResponseInterceptor`), and every list is `{ data, total, page, limit, totalPages }` (`page`
1-based). `src/lib/backend-envelope.ts` has the two helpers every feature's `<f>.api.ts` uses:
`envelope(itemSchema)` for a single resource, `paginatedResponse(itemSchema)` for a list (→
`{ items, total }`, what `@repo/table` expects) and `toBackendPage({ page, pageSize })` → `{ page,
limit }`. Never hand-roll this unwrapping in a feature file.

## Private images

A pose/background/model photo is served by the backend behind the same `JwtGuard` as everything
else (`GET /api/poses/:id/image`, …) — not a public URL. `src/app/api/proxy-image/[...path]/route.ts`
streams it with the access token (binary, so it can't go through the JSON-only `/api/proxy`);
`src/lib/image-src.ts` turns the backend's absolute URL into a `/api/proxy-image/...` path for
`<Image unoptimized>` (not `next/image`'s own optimizer — it would need to reach the private route
itself with the cookie, which it does not forward). A **generation/catalog-item result**, by
contrast, is a presigned MinIO URL already (`resultUrl`): use it directly, no proxy.

Multipart uploads (pose/background/model creation) are JSON-proxy-incompatible too:
`src/app/api/upload/route.ts` forwards a `FormData` to one of an allow-listed set of backend
endpoints (its `endpoint` field), with the access token.

## Auth (BFF + one httpOnly cookie, admin only)

```
POST /api/auth/otp/send    → GET /api/getOtp     {phone}              (backend SMSes a 4-digit code)
POST /api/auth/otp/verify  → POST /api/verifyOtp {phone, otp} → {accessToken, isNew}
                            → GET /user/me (with the token) → cookie, IF role === "admin"
POST /api/auth/otp/resend  → POST /api/resendOtp {phone}   (90 s cooldown in the UI, backend's own)
POST /api/auth/logout      → clears the cookie
```

- One JWT, no refresh token, no logout endpoint upstream: the session ends when the JWT expires
  (cookie `maxAge` from its `exp`, else `AUTH_TOKEN_TTL_SECONDS`, default matches the backend's own
  7-day `JWT_EXPIRES_IN`) or on any upstream 401.
- **Admin gate is server-side, not just UI**: `verifyOtp` alone does not sign a seller in.
  `src/server/auth/upstream-auth.ts`'s `withAdminUser` fetches `/user/me` right after verifying and
  throws (403, `FORBIDDEN`) — no cookie is ever set — unless `role === "admin"`. A seller phone can
  request and verify an OTP, but the cookie is simply never written, so `src/proxy.ts`'s route guard
  still sends them back to `/login`.
- `features/auth/auth.backend.ts` is the ONLY file that knows the backend's auth contract
  (`AUTH_ENDPOINTS`); it has no env and is imported by the browser too (`meResponse`).
- `/api/proxy/*` adds the Bearer token; `getOtp`/`verifyOtp`/`resendOtp` are blocked there (reachable
  only through `/api/auth/*`).
- No rate limiting here: `getOtp`/`resendOtp` share an hourly limit on the backend itself.

## Users

`/users`: `GET /user` (admin only; `features/users`, `users.api.ts` is the only file that knows the
API). Toolbar search is the backend's own `search` (phone or name substring); Filters drawer has
`role` (admin/user) and `verification` (verified/unverified). No sorting. Row actions: a link to
`/wallets?userId=` (credits) and "deactivate" (`DELETE /user/:id`, soft delete — there is no
reactivate endpoint yet, by design: ask before adding one).

## Catalog: models, poses, backgrounds

`/models`, `/poses`, `/backgrounds` (sidebar: "کاتالوگ مشترک"): each `features/<f>/<f>.api.ts` is
the only file that knows its API. Poses and backgrounds are `GET/POST /api/poses|backgrounds` (one
image, `name` from a fixed enum); models are `GET/POST /api/models` (name, gender, `hasHijab`,
three photos — front/left/right). An admin-created model is always shared (`creatorId: null` on the
backend), so `GET /api/models` as an admin already answers with every shared model — no separate
admin-wide endpoint exists or is needed. **Create only** — no edit/delete UI yet for any of the
three; ask before adding one.

## Credits: packages, settings, wallets, transactions, payments

- `/credit-packages` (sidebar: "اعتبار و پرداخت"): `GET/POST/PATCH /admin/credit-packages` — a
  **plain array**, not paginated (there are only ever a few); the admin creates a package (name,
  credits, price in Toman) and toggles `active` inline. No rename/reprice UI yet (a package's price
  is fixed once bought purchases have started) — ask before adding one.
- `/credit-settings`: `GET/PATCH /admin/credit-settings` — `catalogCost`, `generationCost`,
  `signupBonus`. One form, loaded with react-hook-form's `values` (not `defaultValues`) so it
  resyncs after a save.
- `/wallets`: `GET/POST /admin/wallets/:userId(/adjust)` — a manual lookup by user ID (`?userId=`,
  also reachable from a Users row) showing balance + current costs, and a form to add/take credits
  with a note (the backend never lets the balance go below zero — a negative amount that would is a
  402, surfaced as a form error).
- `/wallet-transactions`, `/payments`: `GET /admin/wallet-transactions|payments` — read-only,
  paginated, filter by `userId` only (the backend has no `type`/`status` filter on
  wallet-transactions, and no filter beyond `userId` on payments — don't invent query params it
  doesn't support).

## Oversight: catalog items, generations

`/catalog-items`, `/generations` (sidebar: "نظارت"): `GET /admin/catalog-items|generations` —
**not the same as** `/api/catalog`/`/api/generations` (those are seller-scoped; these two admin
routes were added specifically for this panel, see `online-shop-tools-api`'s AGENTS.md/commit
history). Read-only, paginated, filter by `status` and `ownerId`. `resultUrl` here is a presigned
MinIO URL (5 minutes), not a private-image path — never route it through `/api/proxy-image`.

## AI usage, catalog test

- `/ai-calls` (sidebar "نظارت"): `features/ai-calls`, `GET /admin/ai-calls` (+ `/summary`) — every
  AI call the backend recorded: summary cards (cost, tokens, duration avg/p95/max), a table filtered
  by status/reference type/ID/provider/model/date, and a details dialog (prompt, every token count,
  request ID, rate-limit headers, response body). `ai-call-format.ts` holds the number formatting.
- `/catalog-test`: `features/catalog-test` — pick the audience, category → garment type and
  material, upload front/back/worn photos to
  `POST /admin/catalog-items/test` (through `/api/upload`; free, no credits charged), then follow the
  item via `?item=` (`GET /admin/catalog-items/:id`, polled every 3 s while pending) next to its AI
  calls (`useAiCallsListQuery({ referenceId })`). Test items are the admin's own and also show in
  `/catalog-items`. The result is one landscape reference sheet (front, back, worn); the backend
  also cuts it into its three panels (`panels`), shown side by side with their captions, with a
  link to the whole sheet (older items without panels show the sheet itself).
- `/generation-test`: `features/generation-test` — step 2 (the final picture): pick a completed
  catalog item (any seller's), a model, a pose and a background by their thumbnails
  (`ImagePicker`; the lists come from the existing features' queries, newest 100), then
  `POST /admin/generations/test` (JSON through `/api/proxy`; free) and follow `?item=`
  (`GET /admin/generations/:id`, polled every 3 s) next to its AI calls.
- `/model-poses` (sidebar "کاتالوگ مشترک"): `features/model-poses` — the base photo of each model
  in each pose (`GET/POST/DELETE /admin/model-poses`, upload through `/api/upload`; a second
  upload for the same pair replaces the photo). `/generation-test` picks the strategy
  (`full-generation` | `base-edit`); with `base-edit` one base-photo picker replaces the model
  and pose pickers; `/generations` shows each row's strategy. `ImagePicker` lives in `src/components`.
- **Zip download**: every row of `/catalog-items` and `/generations` (actions column) and both
  test runs have a download button — `catalogItemArchiveHref(id)` / `generationArchiveHref(id)`
  (`GET /admin/…/:id/download`, every image the item used plus `prompt.txt`), a plain
  `<a download>` through `/api/proxy-image`, which passes `Content-Disposition` on.
- Garment types and materials: `features/catalog-items/schemas/garment.ts` mirrors the backend's
  fixed lists (`src/modules/catalog/garment.ts`) — add a key in both, plus its label in
  `messages/fa.json` → `Garment`. A key the panel does not know yet reads as `null` (`.catch`).
- Colors are NOT a code list: the backend's `colors` table, read through `features/colors`
  (`GET /api/colors`, `useColorsQuery`; name and hex come from the backend, no labels in
  `messages`). The test form's color select shows a swatch per option (`OptionSelect`'s `swatch`).

## Dashboard

`/dashboard`: `features/dashboard`, four stat cards (users, catalog items, generations, active
packages), each linking to its page. Deliberately minimal — no golden_pen-style greeting/clock/
Jalali calendar; `useDashboardStats` cross-imports the list queries of other features purely for
their `total` (one row, `pageSize: 1`), the same pattern golden_pen used for its own admin pulse.

## Landing

`/` (`src/app/[locale]/(marketing)/page.tsx`, outside the authenticated `(app)` shell): the public
product page, migrated verbatim from `javadyousefi1/online-shop-tools`'s `apps/sample` (its own
`/studio` route, `features/landing`) — `features/landing/components/studio-landing.tsx` +
`studio-landing.module.css` (CSS module; brand "رخت‌نما") + `look-preview.tsx`/`use-look-preview.ts`
(the before/after slider), `public/landing/*.webp`, and the `Landing` message namespace (~75 keys).
Only `ROUTES.studio` → `ROUTES.landing` changed in the component. `PUBLIC_ROUTES` is
`[ROUTES.landing, ROUTES.login]`; every CTA on the page is `ROUTES.login`. Unlike every other page,
`/` is meant to be indexed: `app/robots.ts` allows exactly `/` (`allow: "/$"`) and disallows
everything else, and the page overrides the sitewide noindex `robots` metadata default
(`lib/seo/metadata.ts`) back to `{ index: true, follow: true }`.

## Tests

Unit only for now: `bun test` (`*.test.ts` next to the code — schemas, `format-date`,
`nav-active`, `breadcrumb-trail`, `active-filters`). No e2e yet (see "No MSW mocks" above).
