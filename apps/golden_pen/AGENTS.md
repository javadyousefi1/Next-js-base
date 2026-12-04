# apps/golden_pen — AGENTS.md

Golden Pen, the admin panel: a lean copy of `apps/sample` (same structure, rules and tooling) with phone-number
auth against the back-office API. **Copy patterns from `apps/sample`** (names, folders, comments);
repository rules: [`../../AGENTS.md`](../../AGENTS.md), app conventions:
[`../sample/AGENTS.md`](../sample/AGENTS.md). It has no examples, tables, chat, PWA, Redis or
access control (yet). Dev/start port **3002**.

**Persian only** (RTL, `messages/fa.json`): one locale, no URL prefix (`/settings`; next-intl
rewrites to `[locale]` internally), no language switcher. Don't add English strings.

## Data layer

Same as `apps/sample` (rule `data-fetching.md`): one `features/<f>/<f>.api.ts` per feature with endpoint,
backend schemas + mapping, hierarchical keys (`usersKeys`), and **ready hooks** — one-expression
`useApiQuery`/`useApiMutation` consts (`@/lib/query/api-hooks`; `useUsersListQuery`, `useIdentityActionMutation`, …) with
`invalidates` and `silent`; callers add UI
callbacks with `mutate(vars, { onSuccess })`. Server-needed parts stay in `<f>.backend.ts` (`auth`, `profile`
upload). Pages do not prefetch: toolbar and table sit in `<Suspense>` with their placeholders (CLS test).
Tables: `toTableController` + `<DataTableView>` (rows + pagination; the toolbar stays outside, see below).
Cross-feature refresh is explicit: a mutation that changes users or invite links also invalidates
`dashboardKeys` (kept in `dashboard.backend.ts` to avoid an import cycle).

## Back-office API

- No special header: the super-admin calls go under `/backoffice`, the lawyer calls have no prefix (new API,
  spec `frontend-api.md`). Migrated: auth (`/auth/*`, `GET /users/me`) and the lawyer's clients and invite links
  (`/users*`, `/user-invite-links*`, below); the super-admin `/users`, `/invite-links`, `/identity-requests` and
  `/profile` still use the old `/User/*` paths (and their mocks) until their phase.
- `features/auth/auth.backend.ts` is the ONLY file that knows the backend's auth contract
  (`/auth/login|request-otp|resend-otp|verify-otp|register|refresh-token|logout`, `/users/me`). Endpoint paths live in the feature that owns them (`AUTH_ENDPOINTS`, `USERS_ENDPOINT`, …).
- `REGISTER_ROLE_ID = 2` (lawyer): this panel registers lawyers. Roles: `super-admin`, `lawyer`, `intern`, `client`.
- Errors are problem responses: `title` = code, `detail` = message; validation errors come as
  `errors[{code, description, type}]`. `bffError` forwards a 4xx as `{message, errors[{code, message}]}`
  (`lib/http/upstream-errors.ts`; `message` = the entries' texts, not the summary), and forms show it with
  `upstreamReason` / `serverMessage` (`lib/http/server-message.ts`) before their own fallback text.

## Auth (BFF + two httpOnly cookies)

```
password: POST /api/auth/login        → {phoneNumber, password} → {requiresOtp, tokens} → GET /users/me → cookies
otp:      POST /api/auth/otp/send     → POST /auth/request-otp {phoneNumber} → 204 (backend SMSes a code)
          POST /api/auth/otp/verify   → {phoneNumber, code} → Tokens → GET /users/me → cookies
          POST /api/auth/otp/resend   → PUT /auth/resend-otp {phoneNumber} → 204 (60 s cooldown in the UI)
register: POST /api/auth/register     → {firstName, lastName, phone, roleId, password} → Tokens → signed in (no OTP)
logout:   POST /api/auth/logout       → best-effort POST /auth/logout {refreshToken}, clears both cookies
```

- Cookies `access_token` (maxAge from its JWT `exp`) and `refresh_token` (its `exp`, else `REFRESH_TOKEN_TTL_SECONDS`).
- Refresh is server side only (`server/auth/refresh.ts`, deduped per refresh token in-process because it rotates):
  `withSession` refreshes when the access cookie is missing, or once after an upstream 401 and retries once; a
  failed refresh ends the session (`bffError` clears both cookies). `proxy.ts` treats either cookie as signed in.
- `/api/proxy/*` adds the Bearer token; every `auth/*` and `backoffice/auth/*` path (and the old token endpoints) is blocked there.
- No rate limiting here: the backend is expected to throttle SMS.

## Mocks (`API_MOCKING=enabled`: e2e tests and demos; `.env.example` uses the real API)

MSW in `src/mocks` imitates the API (error `detail`s in Persian, like the backend: forms show them). Super-admin `09120000000` / `admin123`, lawyer `09121111111` / `lawyer123`;
the SMS code of every phone is `123456`; refresh tokens rotate (a reused one is rejected); a registered user is a lawyer.

## Users table

`/users`: `GET /User/GetAll` (`features/users`, `users.api.ts` is the only file that knows the API).
The toolbar search is `FullName`; the Filters drawer has `PhoneNumber`, `Role` (`USER_ROLES`, ids 1-4,
sent as the role name) and `IdentityStatus` (0-5); `IncludeIdentity=true` is always sent; no sorting.
`PAGE_INDEX_BASE` (`users.api.ts`, now 1) is a guess: set 0 if the API's `PageIndex` is 0-based.

## Invite links

`/invite-links`: `GET /User/InviteLink/GetAll` (`IsUsed` filter, paging; no search, no sorting, so the
toolbar hides the search box) and `POST /User/InviteLink/Create` (`features/invite-links`,
`invite-links.api.ts` is the only file that knows the API; `PAGE_INDEX_BASE` comes from users).
Create: the page-header button opens a `modal.open` form (first/last name, phone, optional
`expiresInDays`; empty = the server's default); on success the modal stays open and shows the
`inviteUrl` with a copy button, and the lists and dashboard counts are invalidated. 400/409 show the server's message.
Status is derived in the mapper: used, else expired (`!isValid`), else active.

Sidebar: one collapsible item "مدیریت کاربران" (`NavParent` in `config/navigation.ts`) holds
کاربران and لینک دعوت; `features/shell/nav-active.ts` marks it active/open when a child is current (the longest
matching child wins: `/clients/invites` is not also `/clients`). Items and groups have an optional `roles`
(`filterNavByRoles`, effective roles from `useSessionRoles`): «مدیریت کاربران» is `super-admin` only, «موکلین» `lawyer`
only; an item without `roles` is for everyone, and while the session loads only those show.

## Clients (lawyer)

`/clients` (sidebar section «پرونده و موکل» → «موکلین» → «لیست موکلین», role `lawyer`; the active sub-item shows a count badge, `use-nav-count.ts`):
`features/clients`, `clients.api.ts` is the only file that knows the API. Design v2 (roomy table: `variant="roomy"` of the
data-table components). List `GET /users` (`search` toolbar, `type` 1/2, `fromDate` from the `period` preset 7/30/90 days,
`isClientDeleted` from `view=removed`, 1-based `pageIndex`; no sorting); four summary cards from `GET /users/summary`
(they count the search and the removed view, not type or period): each card is a filter and the matching one is
highlighted («کل موکلین» clears type and period, «جدید این ماه» = `period=30`, the type cards toggle `type`). Header:
outline link «لینک‌های دعوت» + «موکل جدید». Footer «نمایش ۱ تا ۶ از ۶ موکل». Row name or menu → 440px details sheet
(right edge): `GET /users/me?userId=&includeIdentity=true` (own key) + edit `PUT /users` `{type: 3, userId, profile}`;
«پرونده جدید» / «ثبت جلسه» have no API yet: shown disabled with «به‌زودی»; «نحوه آشنایی» is a select of four texts.
«موکل جدید» (segmented type, address behind «افزودن آدرس»): `POST /users` (id as a JSON string);
`Users.InvitationRequired` (409) shows «این شماره حساب دارد» and a button that swaps the modal for the invite dialog
prefilled with the name and phone (`invite-defaults.ts`). Remove (confirm) / restore: `PUT /users/{id}/manage`
`{rqType: 1 | 2}`. National id 10 digits (individual), 11 (legal entity); a phone is 11 digits starting with 0 (landlines too).
Writes invalidate `clientsKeys.all` (list, summary, detail); the dashboard counts are the old API, so no `dashboardKeys`.
The mock seeds the design's six clients (dates drawn for `DESIGN_TODAY`; relative filters are shifted by the distance to now).

## Client invites (lawyer)

`/clients/invites` (second child of «موکلین»): `features/client-invites`, `client-invites.api.ts` is the only file that
knows `/user-invite-links*` (never sends `lawyerId`). A dismissible «دعوت موکل در سه قدم» card (`localStorage`), then the
toolbar: search (`q` → API `SearchKey`: note or client name) and a Filters drawer with `status` (active 1, used 2, closed 5 =
expired or revoked) and `deleted=included` (`includeDeleted`); no tabs, no sorting. Footer «۴ لینک · ۲ فعال» from
`GET /user-invite-links/summary` (page buttons only when there is more than one page). The link cell shows `…/join/<token>`
(`shortInviteLink`) with a copy icon on active links. The row status is derived by `inviteStatusOf` (deleted, used, revoked,
expired, active); `inviteActionsFor(status)` (pure, tested) lists the `PUT /user-invite-links/{id}/manage` actions the API
allows (`rqType` cancel 1, undo 2, renew 3, delete 4, restore 5; delete asks first). The create modal is a 1/3/7/30 day
segmented control + a note (the invitee fields appear only when prefilled by «موکل جدید»), ending in a «لینک آماده است»
step with a copy button. Errors show the server's `detail` (400/409).

## Identity requests

`/identity-requests` (sidebar: third child of «مدیریت کاربران»): `features/identity-requests`,
`identity-requests.api.ts` is the only file that knows the API. The list is `GET /User/GetAll` with
`IncludeIdentity=true` (users fetcher and mapper reused); the `status` tab (`requested` default, `verified`,
`rejected`, `revoked`, `all`) is its own URL key, not a filter. The review sheet reads
`GET /User/Get?userId=&includeIdentity=true` (profile mapper reused). Actions: `PUT /User/Identity`
`{ actionType, userId?, message? }` → 204; `IDENTITY_ACTION` = request 1 (the signed-in user, needs a complete
profile), verify 2, reject 3, revoke 4 (super-admin only, `SUPER_ADMIN_ROLE`; reject/revoke need `message`).
Verify needs a Requested target, revoke a Verified one. Errors: ProblemDetails `errors[].code`
(`UserErrors.ProfileNotComplete`, `IdentityNotInRequestedState`, `InvalidIdentityAction`), forwarded by the BFF
(`bffError` keeps the upstream `errors` for 4xx). The profile's identity tab has the request card.

## Role switcher (UI only)

A real super-admin (session roles include `super-admin`) gets «نمایش به‌عنوان» at the top of the sidebar
footer (`features/auth`: `role-switcher.tsx`, icon + dropdown when collapsed) and an amber badge with × in the
header (`view-as-badge.tsx`). The choice is the session cookie `gp_view_as` (non-httpOnly, path `/`, no max-age,
shared by all tabs; logout clears it; ignored and removed for non-super-admins or unknown values). It changes only
the UI: the backend still sees the real super-admin token. Every role-based UI decision uses
`useSessionRoles().roles` (effective roles; pure rules in `view-as.ts`), never `user.roles`; the switcher itself
uses `isRealSuperAdmin`. "View as lawyer" shows no lawyer pages or counts (the lawyer APIs reject a
token with `super-admin`). E2E: `e2e/role-switch.spec.ts`.

## Profile

`/profile` (user menu → «پروفایل»; no sidebar item): `features/profile`, `profile.api.ts` is the only
file that knows the API (the upload form + `validateUploadForm`, shared with the BFF route, are in `profile.backend.ts`). Read: `GET /User/Get?includeIdentity=true` (own query key, separate from the
session). Write: `PUT /User/Update` through the proxy: `type` 1 = info, 2 = identity (every key of the
section is sent, nullable; the other section is `null`; the response does not return the office address,
so that form part starts empty). Upload: `POST /User/Upload` is multipart, so it goes through its own BFF
route `/api/upload` (`API_ROUTES.upload`; `validateUploadForm` checks `uploadType` 1 = avatar / 2 =
identity document with `fieldType` `licenseFile` | `documents`, type JPEG/PNG(+WebP/PDF for documents),
5 MB). An avatar upload without a file deletes the avatar. Province/city selects: `features/base-info`
(`GET /base-info/enums`: `type=1` provinces, `type=2&parentId=` cities). The identity status label is
`useIdentityStatusLabel` (users feature).

## Landing

`/`: public Persian product presentation in `features/landing`, outside the authenticated shell.
Login CTAs use `ROUTES.login`; successful login defaults to `/dashboard`. Capability copy describes
the final product vision from the supplied reference, not newly implemented panel tools.

## Dashboard

`/dashboard`: `features/dashboard`: hero (greeting, Jalali date, Nowruz chip, SVG analog wall clock `wall-clock.tsx`, rendered after mount), today card, Jalali month calendar
(fixed solar holidays only), the pulse (a super-admin: counts from the users / invite-links lists with `PageSize=1`, read
`totalCount`; a lawyer: clients and active invite links from the two summaries, same card sizes; `use-dashboard-audience.ts`,
other roles: none, and the requests wait for the roles) and quick actions (`use-quick-actions.ts`: four tiles per role). Pure helpers: `dashboard-dates.ts`, `clock-angles.ts` (hand angles never spin back).

## Tests

Unit: `bun test` (`*.test.ts` next to the code). E2E: `e2e/*.spec.ts` (Playwright against
`next start` + MSW, Persian labels, plain URLs like `/login`). Skill: `write-e2e-test`.

## Deploy

`bun run docker:image` (repo root) first asks for the app, builds its image for `linux/amd64` and
saves it to `docker-images/`; it prints the `scp` / `docker load` / `docker run` commands for the
server. Production `NEXT_PUBLIC_*` values (baked in at build time) go in `.env.production` here.

## No layout shift (CLS < 0.05, `e2e/layout-shift.spec.ts`)

- Tables: one size for every state (`components/data-table/data-table-layout.ts`: header 2.5rem, rows 3rem, body = `pageSize` rows);
  the toolbar (`*-toolbar.tsx`, URL state only) sits outside the data's Suspense; badges row and pagination bar have fixed heights.
- Profile (`?tab=info|identity|documents`): side card + tabs; `profile-skeleton.tsx` heights are measured, keep them in sync.
- CSP `img-src` allows any http(s) image (avatars come from object storage on another host); tighten once the storage origin is fixed.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
