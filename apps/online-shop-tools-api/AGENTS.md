# NestJS API

Read [the backend guide](../../docs/backend.md) before changing an API module.

- Use the existing module → controller → service → repository structure. Controllers
  validate DTOs and declare route guards. Services own domain behavior and persistence.
- Read settings from ConfigService. Store PostgreSQL changes in reversible TypeORM
  migrations and keep the runtime and migration CLI using the same entities.
- Keep the standard response interceptor and exception filter. Apply JWT and role
  guards at the route boundary. The JWT strategy reloads the user and current role.
- Keep OTP state and rate limits in Redis and provider-specific details in SmsService.
- Background work belongs in the worker (`*WorkerModule`, started by `worker.ts`). A job that
  produces one result per row uses `RowJobs` (`src/jobs`); copy the generation module's job,
  processor and handler. Call the AI only through `AiGateway` (`src/ai`), which enforces the
  limits shared by all workers and records every call (tokens, cost, time, errors) in
  `ai_calls`. Changing a prompt in `src/ai/prompts.ts` → bump its version.
  Use the messaging module for every queue (`src/messaging/README.md`): enqueue with
  `enqueueMessage` in the transaction that writes the data, consume with a `MessageHandler` registered on
  `MessagingWorker`, and keep handlers idempotent. Never publish to RabbitMQ directly.
- Run `pnpm run typecheck`, `pnpm test` and
  `pnpm run build`. Run the PostgreSQL tests with `TEST_DB_NAME` (see the
  backend guide) when touching the catalog or messaging. For auth changes, also exercise the
  OTP and protected profile flow in the backend guide.

Use pnpm for the standalone API package. The frontend and shared packages use Bun.
