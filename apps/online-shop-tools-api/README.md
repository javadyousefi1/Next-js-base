# Online Shop Tools API

Standalone NestJS backend (PostgreSQL, Redis, MinIO, RabbitMQ, phone OTP auth). Migrated from the
`online-shop-tools` repository; kept out of this monorepo's Bun/Turborepo workspace on purpose —
it uses **pnpm**, lives under `apps/` but is excluded from the workspace and is built, tested and deployed on
its own.

- Docs: [`docs/backend.md`](docs/backend.md) (architecture, failure handling, credits), [`docs/PRD.fa.md`](docs/PRD.fa.md) (product, Persian).
- OpenAI (catalog step, not wired yet): [`docs/openai-image-api.fa.md`](docs/openai-image-api.fa.md) (API research: models, params, limits, errors, cost — read first), [`docs/catalog-openai-implementation.fa.md`](docs/catalog-openai-implementation.fa.md) (implementation draft from GPT, reviewed in §12 of the research doc).
- Dev infra (Postgres/Redis/MinIO/RabbitMQ): `docker compose -f docker/docker-compose.yml up -d`.
- Install: `pnpm install --frozen-lockfile`. Commands: `pnpm run dev`, `pnpm test`, `pnpm run typecheck`, `pnpm run build`.
- Manual testing UI: open `api-console.html` directly in a browser.
