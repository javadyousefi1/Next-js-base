# Backend architecture

| Path                              | Responsibility                                                      |
| --------------------------------- | ------------------------------------------------------------------- |
| `src/main.ts`            | HTTP bootstrap, CORS, validation, response format and Swagger       |
| `src/worker.ts`          | Worker bootstrap: catalog and generation jobs without HTTP          |
| `src/app.module.ts`      | Nest modules and PostgreSQL registration                            |
| `src/modules/auth`       | Phone OTP, account verification and access tokens                   |
| `src/modules/user`       | Protected profile, role checks and admin user management            |
| `src/modules/model`      | Shared and private photo models with three angle images             |
| `src/modules/pose`       | Admin-managed shared pose catalog                                   |
| `src/modules/background` | Admin-managed shared background catalog                             |
| `src/modules/catalog`    | Private clothing catalog and step 1 (prepare the garment image)     |
| `src/modules/generation` | Step 2: generation requests and the final picture                   |
| `src/jobs`               | Shared job state machine (`RowJobs`), reconciler, `produceImage`    |
| `src/ai`                 | AI gateway with shared limits, Sharp stand-ins until the real API   |
| `src/modules/health`     | PostgreSQL, Redis, MinIO and RabbitMQ status                        |
| `src/services`           | Redis cache, Kavenegar adapter and MinIO storage                    |
| `src/messaging`          | Transactional outbox and RabbitMQ consumers, reusable by any module |
| `src/common`             | Guards, decorators, DTOs and small helpers shared by modules        |
| `test`                   | Unit tests, and PostgreSQL and Redis integration tests              |
| `src/database`           | Migration CLI data source and schema migrations                     |

## Run and verify

Install the API dependencies with `pnpm install --frozen-lockfile`.
From this folder, run `docker compose -f docker/docker-compose.yml up -d`. Copy
`.env.example` to `.env` and set `JWT_SECRET` to a random secret
of at least 32 characters. Then run `pnpm run migration:run`, then
`pnpm run seed` (it makes the admin phones listed in
`src/database/seed.ts` admins, creating or reactivating them; safe to re-run), and
`bun run dev:api`. Swagger is at [localhost:3001/docs](http://localhost:3001/docs).
Use a fresh database for this starter.

1. Send `POST /api/getOtp` with `{"phone":"09120000000"}`. A development API
   configured with `SMS_MODE=console` prints the generated OTP to its console.
2. Send `POST /api/verifyOtp` with the same phone and the four-digit string in
   `otp`. Read the access token and first-login flag from the response's `data`.
3. Send the token in the `Authorization: Bearer …` header to `PATCH /user` with a valid profile update. Verify that missing or invalid tokens return 401.
4. Verify the resend cooldown with `POST /api/resendOtp` and check `GET /health`
   for database, Redis, MinIO (`storage`) and RabbitMQ (`queue`) status. The
   status is `degraded` when any of them is down.

`getOtp` and `resendOtp` share one hourly limit per phone, set by
`OTP_MAX_REQUESTS_PER_HOUR` (default 5). Going over it returns 429 with
`retryAfter` in seconds. An active resend cooldown returns 409.

For SMS delivery use `SMS_MODE=kavenegar` and set `KAVENEGAR_API_KEY` and
`KAVENEGAR_OTP_TEMPLATE`. JWTs carry an access token only. The sample frontend
retains its existing MSW and BFF demo contract and runs independently.

For manual testing, open `api-console.html` at the repository root in a
browser (a double click is enough). It has forms for every route: sign in with
OTP, profile, catalog, generations (with dropdowns filled from your catalog,
models, poses and backgrounds), models, poses, backgrounds, users, and any
custom request, with every response in a log. It talks to
`http://localhost:3001` by default. In development the API also accepts the
`null` origin a page opened from disk sends; other environments do not.

## Tests

`pnpm test` runs the API tests with Node's test runner. Unit tests
cover the job contract, delivery handling, backoff and the MinIO timeout. The
catalog pipeline tests need PostgreSQL and run only when `TEST_DB_NAME` names a
database ending in `_test`, because they truncate tables. They apply the
migrations themselves and use the other `DB_*` settings:

```bash
createdb -h 127.0.0.1 -U shop_tools online_shop_tools_test
TEST_DB_NAME=online_shop_tools_test pnpm test
```

`pnpm run test:chaos` runs the pipeline against real PostgreSQL,
Redis, MinIO and RabbitMQ in a separate Docker Compose project, in about 10–12
minutes. The image generator stand-in acts like a slow, unreliable AI API
(`CATALOG_FAKE_AI_LATENCY_MS`, `CATALOG_FAKE_AI_FAULTS`, refused in production):
items whose ID starts with `0` always fail, with `1` or `2` fail once. While
uploads continue, the script publishes an invalid message, kills a worker,
RabbitMQ, MinIO, PostgreSQL and the API, and purges the queue to simulate lost
broker data. It then checks that every item reached exactly its expected status
and attempt, that results download through their signed links, and that nothing is left unpublished,
queued or parked except the invalid message. It also fails unless the worker
logs show every failure path ran: retries, deferrals, redeliveries, RabbitMQ
pauses, reconciler recoveries and parking. Stop the dev stack first; set `KEEP=1`
to keep the containers and logs for inspection.

## Run modes

`main.ts` reads `RUN_MODE`. The default, `all`, serves HTTP and also runs the
catalog worker in the same process, so `bun run dev:api` alone is enough
locally. With `RUN_MODE=api` the process serves HTTP only and never connects to
RabbitMQ. Run the worker separately with `pnpm run start:worker`
(`bun run dev:worker` in development). The worker is a Nest application without
an HTTP server. It runs the messaging module (outbox relay, consumers, outbox
cleanup) and the catalog reconciler. See
[`src/messaging/README.md`](../src/messaging/README.md) for how
messages flow and how to add a consumer for a new feature.

Run any number of workers next to any number of API processes. Outbox rows
are claimed with `FOR UPDATE SKIP LOCKED`, and the processor settles each item
attempt once. `/health` reports `queue` only for a process that runs the worker.

## Extend a module

Add a module, controller, service and DTOs next to the existing modules. Reuse the
shared helpers: `StorageService.uploadAll` for uploads, `paginated`/`pageWindow`
for lists, `imageUploadLimits`, `@PrivateImage()` and `streamFile` for image routes. Wire the
module in AppModule. Add new entities to `ENTITIES` in `src/entities/index.ts`,
which both the runtime and the migration data source register, generate a migration and review its up and down behavior before applying it.
Keep request validation and guards at the HTTP boundary and keep persistence in services.

## Model catalog

All model routes require a bearer token. The existing `admin` role is the highest
role and creates shared models with `creatorId: null`. A regular account creates
private models with its own user ID. The API assigns ownership from the
authenticated account and applies the same visibility filter to metadata and images.

| Method | Path                            | Input or response                                                |
| ------ | ------------------------------- | ---------------------------------------------------------------- |
| POST   | `/api/models`                   | Multipart `name`, `gender`, `hasHijab`, `front`, `left`, `right` |
| GET    | `/api/models`                   | Metadata for shared and own models, with `page` and `limit`      |
| GET    | `/api/models/:id`               | Metadata and absolute image URLs                                 |
| GET    | `/api/models/:id/images/:angle` | Binary image, using `front`, `left` or `right`                   |

Send `gender` as `male` or `female` and `hasHijab` as `true` or `false`.
New models require both fields. Existing rows return `null` for each unknown value.

Upload exactly one JPEG, PNG or WebP per angle, at most 5 MiB per photo.
The API uploads photos to the private MinIO bucket configured by `MINIO_BUCKET`.
PostgreSQL stores object keys only. The image route checks model visibility and
streams the requested object through the API.

Set the API's `MINIO_ACCESS_KEY` and `MINIO_SECRET_KEY` to match the MinIO
instance. Run the migration with MinIO available when upgrading a database with
existing models. It copies the three photos for each row before dropping the old
binary columns. Re-running after a failed migration reuses the same object keys.
Rollback restores those columns from MinIO and leaves the objects intact.
Accessing someone else's private model or
image returns 404, including when the requesting account is an admin.

## Pose catalog

`pose` is a shared catalog for signed-in users. Only admins can add entries.
Each entry has one MinIO image and one of these names: `Full body`, `Mid body`,
`Upper body` or `Lower body`. Multiple poses can share a name.

| Method | Path                   | Input or response                                                       |
| ------ | ---------------------- | ----------------------------------------------------------------------- |
| POST   | `/api/poses`           | Admin only. Multipart `name` and `image` (JPEG, PNG or WebP, max 5 MiB) |
| GET    | `/api/poses`           | List with `page`, `limit` and optional exact `name` filter              |
| GET    | `/api/poses/:id/image` | Stream the pose image from MinIO                                        |

## Background catalog

The `background` table is a shared catalog for signed-in users. Admins can add
one MinIO image per entry. Use `Studio`, `Indoor` or `Outdoor` as the name.

| Method | Path                         | Input or response                                                       |
| ------ | ---------------------------- | ----------------------------------------------------------------------- |
| POST   | `/api/backgrounds`           | Admin only. Multipart `name` and `image` (JPEG, PNG or WebP, max 5 MiB) |
| GET    | `/api/backgrounds`           | List with `page`, `limit` and optional exact `name` filter              |
| GET    | `/api/backgrounds/:id/image` | Stream the background image from MinIO                                  |

### Image upload and migration behavior

Uploads must decode as a single JPEG, PNG or WebP image with at most 16 million
pixels. If an upload fails, the API attempts to delete any objects written by
that request. If the database save fails after upload, objects are retained and
the record ID is logged because the database may already have committed. Check
the record by ID before removing orphaned objects.

The photo migration and rollback permit reads while copying data. Writes to
`models` wait until the migration transaction completes. The final schema
change takes an exclusive lock after the MinIO transfer.

## Private clothing catalog

Use a bearer token on every catalog route. The API derives the owner from the
token and responds with 404 for items and images belonging to another account,
including when the requester is an admin. Originals and results stay in the
private MinIO bucket. Catalog responses return direct MinIO URLs signed for five
minutes after the ownership check. Anyone holding a signed URL can use it until
it expires. Fetch the catalog item again to refresh expired links.

A catalog item is processed as **one job** (step 1): all its photos go to the AI
together, which cleans and arranges them into **one prepared garment image**
(`resultUrl`). Generations (step 2, below) use that image. There is no
regeneration of step 1; a seller who dislikes the result creates a new item.

| Method | Path               | Input or response                                                                                                      |
| ------ | ------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/catalog`     | Multipart `audience` as `women`, `men`, `girls`, or `boys`, plus one to three images named `front`, `back`, and `worn` |
| GET    | `/api/catalog`     | Owner's paginated items: `status`, `resultUrl` and each view's `originalUrl`                                           |
| GET    | `/api/catalog/:id` | One item in the same shape                                                                                             |

An item's `status` is `queued`, then `completed`, or `retrying` (attempts 2–4)
and finally `completed` or `failed`. `resultUrl` is null until it completes.
Images are served only through these signed links; the API has no route that
streams catalog images. Each image follows the existing upload limits,
including 5 MiB per file. Originals stay byte-for-byte intact.

The API writes the item, its originals and one outbox message in the same
PostgreSQL transaction after the originals are uploaded. The message goes to
`catalog.item.prepare.v1` with the payload `{ id, attempt, deferral }`, and
`CatalogJobHandler` hands it to `CatalogProcessor`.

## Generations (step 2)

A generation is a seller's request for one final picture: a model wearing one of
their **completed** catalog garments, in a pose, on a background. A seller can
request any number of generations per catalog item.

| Method | Path                   | Input or response                                                                            |
| ------ | ---------------------- | -------------------------------------------------------------------------------------------- |
| POST   | `/api/generations`     | JSON `{ catalogId, modelId, poseId, backgroundId }`. Returns at once with `status: "queued"` |
| GET    | `/api/generations`     | The seller's generations, newest first, paginated; optional `catalogId` filter               |
| GET    | `/api/generations/:id` | `status` and, once completed, `resultUrl`: a signed link valid for five minutes              |

The request is refused with 404 when the catalog item is not the seller's, the
model is neither shared nor the seller's own, or the pose or background does not
exist; with 409 while the catalog item is not completed. The image keys of every
input are copied into `inputs` when the request is made, so later changes to a
model, pose or background never alter an old result. `GenerationService` has one
`assertAllowed` check where credits and payment will plug in.

The request and its job (`generation.create.v1`) are saved in one transaction.
`GenerationProcessor` downloads the garment image, the model's three photos, the
pose and the background, calls the AI and stores `generations/<id>/result.webp`.

## Jobs and the AI gateway

Both steps share one state machine, `RowJobs` in `src/jobs/row-jobs.ts`. A job's
row (`catalog_items`, `generations`) extends `JobRow` with `status`, `attempt`,
`result_key`, `enqueued_at` and `recovery_count`. A processor does three things:
`load` the row if this attempt is still open, do the work outside any
transaction, and `settle` the outcome under a row lock. `produceImage` in
`src/jobs/produce-image.ts` is the shared work: download the inputs, generate,
upload the result. To add a new image job, copy `generation-job.ts`,
`generation-processor.service.ts` and `generation-job.handler.ts`.

Every AI call goes through `AiGateway` (`src/ai`). It takes a slot from
`AiLimiter`, a Redis-based limit shared by all workers: at most
`AI_MAX_CONCURRENCY` calls in flight (default 5) and `AI_MAX_PER_MINUTE` started
per minute (default 60). Slots are leases, so a dead worker's slot frees itself.
A call is aborted after `AI_TIMEOUT_MS` (default 300 s). On a 429 the gateway
pauses every worker for the provider's retry delay.

`AI_PROVIDER` picks the provider. `stand-in` (default) arranges the inputs with
Sharp, free; development converts its results to grayscale (`CATALOG_GRAYSCALE=false`
disables it). `openai` sends step 1 (catalog) to OpenAI's `POST /images/edits`
(`src/ai/openai-images.client.ts`, plain `fetch`, no SDK retries) with the versioned
prompts in `src/ai/prompts.ts` (`catalog-v*`, `generation-v*`) for both steps. Settings:
`OPENAI_API_KEY`, `OPENAI_BASE_URL` (a relay outside Iran, which the API refuses),
`OPENAI_IMAGE_MODEL`, `OPENAI_GENERATION_QUALITY` (step 2, default `medium`: a face at
`low` looks artificial), `OPENAI_IMAGE_QUALITY` (step 1, default `gpt-image-2` at `low`: the
cheapest setting that kept the item's details in our tests, `docs/openai-image-api.fa.md`
§8), `OPENAI_IMAGE_MODERATION` (the output
size belongs to each prompt's layout: `CATALOG_SHEET_SIZE`).

**Step 1's output** is one reference sheet (1536x1024): the item from the front and
the back (ghost mannequin) and worn by a faceless figure in plain other clothes, on
white. The prompt is built from the item's `audience`, `garmentType`, `material` and `color`
(`src/modules/catalog/garment.ts`: fixed lists, each entry with the English words the
prompt uses; clothing only — top, outerwear, bottom, full body). It names the item and
tells the model to ignore any other clothes the people in the photos wear. Research and limits: `docs/openai-image-api.fa.md`.
**Colors** are a table (`colors`, seeded by the CreateColors migration with ~45 clothing
colors: key, Persian name, English prompt words, hex, family, order, `active`), not a
code list, so they can grow without a deploy. `GET /api/colors` lists the active ones;
`POST /api/catalog` requires `color` (a key; an unknown or inactive one is a 400) and the
item responses return `color: { key, name, hex, family }`. The prompt asks the model to
match the color's shade (its hex) whatever the light in the photos; `multicolor` (no hex)
keeps the photos' colors. A color is never deleted (items reference it): set `active`
false. Since `catalog-v4` the prompt also forbids invented text (unreadable logos become
an unreadable mark) and accessories on the worn figure.
The prompt (since `catalog-v3`) asks for each panel to be exactly one third of the width with
white gaps between them; the worker then cuts the sheet into its three panels
(`src/modules/catalog/catalog-sheet.ts`: the middle of the white gap nearest 1/3 and
2/3, or exact thirds with a warning log when a gap is missing) and stores them at
`catalog/<id>/panels/{front,back,worn}.webp` before `result.webp` (`produceImage`'s
`derived`), so a stored result means its panels are stored too. The detail endpoints
(`GET /api/catalog/:id`, `GET /admin/catalog-items/:id`) add `panels` (signed URLs,
or `null` before completion and for items made before the cut).

**Step 2's output** (`generation-v3`, `1024x1536` portrait) is the product-page photo:
the model wearing the item, in the pose, on the background. It sends 8 images, in this
order and each named in the prompt: the item's three panels (front, back, worn; older
items without panels send the whole sheet as one), the model's front, left and right
photos, the pose and the background. The prompt is ordered by priority: the item exactly
as in its references (color with its hex, fabric, details, fit, no invented text), the
model exactly the same person (no beautifying; her hijab kept as in her photos), only the
body position and framing from the pose (`PoseName` → full body, three-quarter, waist-up,
lower body), and the scene from the background with matching light and contact shadows.
The admin tries it for free with `POST /admin/generations/test` (any seller's completed
item, any model) and follows it with `GET /admin/generations/:id` (with AI totals).

**Every call is recorded** in `ai_calls` (`AiCallLog`), succeeded or not: the
reference (`catalog_item`/`generation` + ID, attempt, deferral), provider, model,
prompt version, every parameter and the full prompt, HTTP status, error type/code/
message, OpenAI's `x-request-id`, limiter wait, start/finish/duration, OpenAI's
processing time, input/output bytes, tokens (input text/image/cached, output
image/text, total), the estimated `cost_usd` with the `price` it used
(`src/ai/openai-pricing.ts`, from secondary sources: verify), the whole response
body without the base64 image, and the rate-limit headers. A failed insert never
fails the job; it logs the whole record instead. The admin reads it at
`GET /admin/ai-calls` (filters: `referenceType`, `referenceId`, `status`,
`provider`, `model`, `from`, `to`) and `GET /admin/ai-calls/summary` (cost, tokens,
average/p95/max duration, by status and by model); `GET /admin/catalog-items` adds
`aiCalls`, `aiCostUsd` and `aiDurationMs` per item. To test the catalog step from the
panel, `POST /admin/catalog-items/test` (multipart, same fields as `POST /api/catalog`)
creates an item owned by the admin **without charging credits** and runs it through the
real worker and AI; `GET /admin/catalog-items/:id` follows it.

**Two step-2 strategies** (`generations.strategy`), to compare on the same inputs:
`full-generation` (above: garment, the model's three photos, pose, background — 6–8 images,
prompt `generation-v3`) and `base-edit`: the model's **base photo in the pose**
(`model_poses`, one per model and pose, uploaded by the admin) is image 1, then the garment's
front and worn panels (or the sheet), then the background — 3–4 images, prompt
`base-edit-v1`: keep the person, pose and framing of image 1, change only the clothes and the
background. Sellers always get `full-generation`; `POST /admin/generations/test` takes
`strategy` (409 when the pair has no base photo). Base photos: `GET/POST
/admin/model-poses` (multipart `modelId`, `poseId`, `image`, portrait only; a POST for a pair
that has one replaces its photo under a new key), `DELETE /admin/model-poses/:id`,
`GET /admin/model-poses/:id/image`. Old photos are never deleted: generations copy the key at
request time. `ai_calls.request.images[]` records each sent image's width and height; the
stand-in records `generation.base-edit` as the operation.

**Download everything as a zip:** `GET /admin/catalog-items/:id/download` and
`GET /admin/generations/:id/download` answer one zip (`application/zip`, store-only,
`src/common/helpers/zip.ts`, no dependency). A catalog item: `photos/{front,back,worn}`,
`catalog-sheet`, `panels/{front,back,worn}`, `prompt.txt`. A generation: `result`,
`catalog/catalog-sheet`, `catalog/panels/*`, `model/{front,left,right}`, `pose`,
`background`, `prompt.txt`. Extensions come from the bytes (jpg/png/webp); a missing object
is skipped; `prompt.txt` is the latest recorded AI call's prompt (version, model, time).

### Failure handling

PostgreSQL is the source of truth for every job (catalog items and generations). RabbitMQ only triggers work.
Each delivery ends in exactly one way: acknowledged after the database commit,
returned to the queue, or copied to a parking queue with a broker confirmation
and then acknowledged. The worker never drops a message.

| Situation                                    | Behavior                                                                                                                                                                                                                                                         |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Missing input, undecodable photo or AI error | The row is `failed` at once (no retries), `failure_reason` keeps why, and its credits are refunded in the same transaction                                                                                                                                       |
| Photos refused by OpenAI (`moderation_blocked`) or another 4xx | Fails and refunds the row like an AI error; `ai_calls` keeps the provider's answer |
| OpenAI 5xx, no answer, bad key (401/403/404) or out of credit (429 `insufficient_quota`) | Defers the job like an outage, never refunds it early; a key or credit problem also pauses every worker for 5 minutes and logs an error |
| Result uploaded, but the outcome was not recorded | The next delivery finds the stored result and completes the row without calling (and paying) the AI again |
| Result generated, but MinIO refuses the upload | The upload is retried in place (1 s, 3 s, 9 s) before the job is deferred, so a paid image is rarely generated twice |
| AI timeout (`AI_TIMEOUT_MS`)                 | Fails the row like an AI error, so an input the AI cannot handle never loops                                                                                                                                                                                     |
| Not finished within `JOB_MAX_WAIT_MINUTES`   | The reconciler fails the row (default 60 minutes after the request) and refunds it, whatever the cause. A result that still arrives later is discarded                                                                                                           |
| AI busy (no slot within a minute) or 429     | Defers the same attempt like a storage outage. A 429 also pauses every worker for the provider's retry delay                                                                                                                                                     |
| Redis (AI limiter) unreachable               | Defers the job; no AI call is made without the shared limit                                                                                                                                                                                                      |
| MinIO unreachable                            | Defers the same attempt through the outbox: 30 s, doubling to at most 10 minutes. Uses no attempt and waits as long as the outage lasts                                                                                                                          |
| MinIO hangs without answering                | The connection is closed after `MINIO_TIMEOUT_MS` (default 30 s) without traffic, and the job is deferred like an outage                                                                                                                                         |
| PostgreSQL unreachable                       | Returns the message to the queue and pauses relay and consumer: 1 s, doubling to at most 1 minute                                                                                                                                                                |
| RabbitMQ unreachable                         | Events stay in the outbox and publish after reconnection, with the same backoff                                                                                                                                                                                  |
| Deadlock or serialization failure            | Returns the message to the queue after 5 s                                                                                                                                                                                                                       |
| Unexpected error                             | Returns the message once. A second failure moves it to `<queue>.parked` so it cannot block the queue                                                                                                                                                             |
| Message the worker cannot parse              | Moves to the parking queue with an `x-parked-reason` header                                                                                                                                                                                                      |
| Lost message (parked, broker data lost, bug) | Every `JOB_RECONCILE_INTERVAL_SECONDS` (default 300), once the queue has no ready messages, the reconciler re-enqueues rows pending for `JOB_STALE_MINUTES` (default 30) with no unpublished message. After 3 recoveries the row is marked `failed` and refunded |
| Worker killed or redeployed mid-job          | The unacknowledged message returns to the queue. The next delivery redoes the work and writes the same result key                                                                                                                                                |

Each worker process runs up to `CATALOG_WORKER_CONCURRENCY` jobs per queue at once
(default 10, the RabbitMQ prefetch). Jobs mostly wait on storage or an external
API, so one process handles several in parallel. Raise it for I/O-bound work and
lower it if images are large and memory is tight. Add worker processes to scale
further. The reconciler waits for an empty queue so a long backlog is never
mistaken for lost messages.

Duplicate messages are expected and harmless: the processor checks the
attempt, and the final transaction locks the row before recording a result.
`enqueued_at` records when the current attempt was last enqueued, and
`recovery_count` how often the reconciler had to step in. Inspect parked
messages in the RabbitMQ management UI. Their items recover through the
reconciler, so parked messages can be purged after inspection.

Deploy schema migrations before new code. When a queue is renamed (as
`catalog.item.generate.v1` became `catalog.item.prepare.v1`), its migration drops
unpublished jobs for the old name and marks pending rows as long enqueued, so the
reconciler re-enqueues them on the new queue. Old queues then receive no new
messages and can be deleted in the RabbitMQ management UI.

The API deletes published outbox events once they are older than
`OUTBOX_RETENTION_DAYS` (default 7). The cleanup runs at startup and then
hourly. Unpublished events are never deleted.

Configure `RABBITMQ_URL` in the API environment and match its credentials with
the Compose broker. Compose preserves broker data in the `rabbitmq-data` volume.
On shutdown the API stops polling and consuming, waits for active work, then
closes the connection. Give the API process time to drain before sending a
forced kill. The broker requeues unacknowledged deliveries after disconnect.

## Credits and payments

Sellers pay for work with credits, not money. Everything lives in `src/modules/wallet`.

- **Ledger.** `wallets` holds one balance per user (never below zero, a CHECK
  constraint). `wallet_transactions` is append-only: one entry per change, with
  `balance_after`. Every change goes through `applyToWallet` in `ledger.ts`, inside
  the caller's transaction: it locks the wallet row, adds the entry and updates the
  balance together. A unique index on `(type, reference_type, reference_id)` means a
  charge, refund or purchase is never applied twice.
- **Costs.** `settings` holds `credits.catalogCost` (5), `credits.generationCost` (10)
  and `credits.signupBonus` (100); the admin changes them with
  `PATCH /api/admin/credit-settings`. A request is charged the cost of that moment
  in the same transaction that saves it and its job; the amount is kept in
  `credits_charged`. Not enough credits → `402` and nothing is saved. Catalog
  uploads check the balance before uploading anything.
- **Refunds.** A failed row is refunded exactly what it was charged, in the
  transaction that fails it (see Failure handling). No retries.
- **Signup bonus.** Granted once, on the first successful OTP sign-in.
- **Packages.** The admin creates them (`/api/admin/credit-packages`, price in
  Toman). `POST /api/wallet/purchases {packageId}` copies the package into a
  `credit_payments` row, opens a ZarinPal session and returns `payUrl`. ZarinPal
  returns the buyer to `WEB_URL/payment/callback?Authority=…&Status=…`; the frontend
  calls `POST /api/wallet/purchases/verify {authority}`. The backend always asks
  ZarinPal (it never trusts `Status`) and, if paid, marks the payment `paid` and adds
  the credits in one transaction. Repeating verify is harmless. If ZarinPal does not
  answer, the payment stays `initiated` (503) and the worker's payment sweeper checks
  it again every minute once it is 15 minutes old, so paid money always becomes
  credits; unpaid ones become `expired`.
- **Admin.** `POST /api/admin/wallets/:userId/adjust {amount, note}` adds or takes
  credits (never below zero). `GET /api/admin/wallet-transactions` and
  `GET /api/admin/payments` list everything (filter with `userId`).

Configure `ZARINPAL_MERCHANT_ID`, `ZARINPAL_SANDBOX` (on by default outside
production) and `WEB_URL`.

### Image URLs

Set `API_PUBLIC_BASE_URL` in production to the public address of the backend,
for example `https://api.example.com`. Local development defaults to
`http://localhost:<APP_PORT>`. Set the same variable locally if the client
reaches the API through a different host. The API image routes still require a bearer token. Catalog links go directly to
MinIO, using its normal endpoint unless you configure `MINIO_PUBLIC_ENDPOINT`,
`MINIO_PUBLIC_PORT` and `MINIO_PUBLIC_USE_SSL`. The public reverse proxy must
preserve the signed host, path and query.
