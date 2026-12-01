# Online Shop Tools API

Standalone NestJS backend (PostgreSQL, Redis, MinIO, RabbitMQ, phone OTP auth). Migrated from the
`online-shop-tools` repository; kept out of this monorepo's Bun/Turborepo workspace on purpose —
it uses **pnpm**, lives at the repo root (not under `apps/`) and is built, tested and deployed on
its own.

- Docs: [`docs/backend.md`](docs/backend.md) (architecture, failure handling, credits), [`docs/PRD.fa.md`](docs/PRD.fa.md) (product, Persian).
- Dev infra (Postgres/Redis/MinIO/RabbitMQ): `docker compose -f docker/docker-compose.yml up -d`.
- Install: `pnpm install --frozen-lockfile`. Commands: `pnpm run dev`, `pnpm test`, `pnpm run typecheck`, `pnpm run build`.
- Manual testing UI: open `api-console.html` directly in a browser.
