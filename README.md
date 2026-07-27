# Project Hive — Backend

Backend bootstrap for **Project Hive**, a reusable Employee Experience and corporate intranet
platform. This repository is a **foundation, not a product**: it provides a professional,
runnable, and extensible base on top of which the real domain (organizations, users, roles,
announcements, events, Kudos, etc.) will be built in later stages.

No domain modules are implemented yet. This stage focuses exclusively on infrastructure:
configuration, database connectivity, logging, health checks, error handling, API contract
tooling, and code quality.

## Stack

- **NestJS** + **TypeScript** (strict mode) — modular monolith, REST API
- **PostgreSQL** via **Prisma ORM** (driver adapters, no SQLite)
- **Swagger / OpenAPI** for API documentation
- **Pino** for structured logging
- **Docker Compose** for local PostgreSQL
- **ESLint** + **Prettier** for code quality

## Requirements

- Node.js 22+ (developed and verified on Node.js 24)
- [pnpm](https://pnpm.io/) (enable via `corepack enable pnpm` if not installed)
- Docker Desktop (or any Docker Engine + Compose v2) for local PostgreSQL

## Installation

```bash
pnpm install
```

`pnpm install` triggers a `postinstall` hook that runs `prisma generate`, so the Prisma Client is
always up to date after installing dependencies or pulling schema changes.

## Environment variables

Copy `.env.example` to `.env` and adjust as needed:

```bash
cp .env.example .env
```

| Variable          | Description                                            | Default                                                      |
| ------------------ | ------------------------------------------------------ | -------------------------------------------------------------- |
| `NODE_ENV`          | Runtime environment (`development` \| `test` \| `production`) | `development`                                              |
| `PORT`              | HTTP port the app listens on                            | `3000`                                                          |
| `DATABASE_URL`      | PostgreSQL connection string (required)                 | —                                                                |
| `LOG_LEVEL`         | Minimum Pino log level                                   | `info`                                                          |
| `CORS_ORIGIN`       | Allowed CORS origin(s)                                   | `*`                                                              |
| `SWAGGER_ENABLED`   | Whether Swagger UI/JSON is exposed                       | `true`                                                           |
| `SWAGGER_PATH`      | Path where Swagger UI is mounted                         | `api/docs`                                                       |
| `POSTGRES_USER`     | Used by `docker-compose.yml` only                        | `hive`                                                           |
| `POSTGRES_PASSWORD` | Used by `docker-compose.yml` only                        | `hive`                                                           |
| `POSTGRES_DB`       | Used by `docker-compose.yml` only                        | `hive_dev`                                                       |
| `POSTGRES_PORT`     | Host port mapped to the PostgreSQL container             | `5432`                                                           |

Environment variables are validated at boot with **Zod** (`src/config/env.schema.ts`). If a
required variable is missing or invalid, the application fails fast with a descriptive error
instead of starting in a broken state.

## Running PostgreSQL locally

```bash
pnpm docker:up     # starts postgres:16-alpine with a persistent volume + healthcheck
pnpm docker:down   # stops and removes the container (volume is preserved)
```

## Database (Prisma)

```bash
pnpm prisma:generate       # regenerate the Prisma Client
pnpm prisma:migrate:dev    # create/apply a migration in development
pnpm prisma:migrate:deploy # apply pending migrations (CI/production)
pnpm prisma:studio         # open Prisma Studio
pnpm db:seed                # run the seed pipeline (see "Seeding" below)
```

The schema currently defines a single technical model, `Ping` (`prisma/schema.prisma`), used only
to verify that the migration pipeline works end-to-end. It is **not** part of the product domain
and will be removed once real domain models (organizations, users, etc.) are designed.

### Seeding

`pnpm db:seed` runs `prisma db seed`, which is configured (in `prisma.config.ts`) to compile and
run `prisma/seed.ts`. The script currently does nothing beyond connecting and logging — no domain
data exists yet — but the pipeline is wired so domain modules can add real seed logic later.

## Running the app

```bash
pnpm start          # standard start
pnpm start:dev       # watch mode
pnpm start:debug     # watch mode with debugger
pnpm build           # production build (outputs to dist/)
pnpm start:prod       # run the compiled build (node dist/main.js)
```

Once running, the API is available under the `/api/v1` prefix (global prefix `/api` + URI
versioning, default version `1`), e.g. `GET http://localhost:3000/api/v1/health`.

## API documentation (Swagger / OpenAPI)

- Interactive UI: `http://localhost:<PORT>/<SWAGGER_PATH>` (default `http://localhost:3000/api/docs`)
- Raw JSON document: `http://localhost:<PORT>/<SWAGGER_PATH>-json`

Swagger is only mounted when `SWAGGER_ENABLED=true`.

To generate a static `openapi.json` contract file at the project root without running the server:

```bash
pnpm generate:openapi
```

This builds the project and boots a throwaway Nest application context (with the same global
prefix, versioning, and Swagger configuration used at runtime) purely to introspect routes and
write the OpenAPI document — it does not start an HTTP listener. `openapi.json` is treated as a
reproducible build artifact and is git-ignored.

## Health checks

```
GET /api/v1/health
```

Implemented with `@nestjs/terminus`. It reports application status and PostgreSQL connectivity
(via a Prisma ping check). A single combined endpoint is used for this bootstrap stage; separating
liveness and readiness probes is deferred until there's an actual orchestration need (e.g.
Kubernetes) that requires it.

## Code quality

```bash
pnpm lint     # ESLint (--fix)
pnpm format   # Prettier
```

TypeScript runs in `strict` mode. The only relaxation is `strictPropertyInitialization: false`,
which is a deliberate, standard exception for NestJS codebases: DTOs decorated with
`class-validator` (e.g. `@IsString() name: string;`) are populated at runtime by the framework,
not via constructor/field initializers, so this flag would otherwise force noisy `!` assertions on
every DTO field. No domain DTOs exist yet in this bootstrap, but the exception is documented here
for when they're added.

## Testing

Jest is configured (`pnpm test`, `pnpm test:e2e`, `pnpm test:cov`) but **no test suites are
included in this bootstrap stage** — that was an explicit decision for this phase. Test coverage
will be added alongside the first real domain module.

## Error format

All errors are normalized by a global exception filter (`src/common/filters/http-exception.filter.ts`)
to a single JSON shape:

```json
{
  "statusCode": 400,
  "code": "VALIDATION_ERROR",
  "message": "The request contains invalid data",
  "details": ["name should not be empty"],
  "timestamp": "2026-01-01T00:00:00.000Z",
  "path": "/api/v1/example"
}
```

Successful responses are returned as-is (no `{ success, data }` wrapper). 5xx errors are logged
server-side with their stack trace; the response body never leaks internal details.

## Logging

Structured logging via `nestjs-pino` (`src/infrastructure/logging/pino.config.ts`):

- JSON logs in production; pretty-printed logs (via `pino-pretty`) in development
- Per-request correlation id (`x-request-id` header if present, otherwise generated), HTTP method,
  URL, status code, and response time
- `Authorization`/`Cookie` headers and `password`/`token` fields are redacted
- No `console.log` calls anywhere in the codebase

## Security baseline

- `helmet` for standard HTTP security headers
- Configurable CORS (`CORS_ORIGIN`)
- JSON/urlencoded body size capped at `1mb`
- Global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) rejects unexpected
  payload properties

Authentication/authorization (Google OAuth/OIDC) is **not implemented yet**. Swagger is already
configured with a Bearer auth scheme placeholder (`addBearerAuth()`) so it can be wired up without
changing the documentation setup. No mock auth, hardcoded guards, or temporary password scheme has
been added.

## Project structure

```text
src/
  main.ts                       # Bootstrap: security, prefix/versioning, pipes, filters, Swagger
  app.module.ts                 # Root module wiring config, logging, database, health
  openapi-generator.ts          # Standalone script that writes openapi.json

  config/                       # Env validation (Zod) + typed configuration namespaces
  common/
    filters/                    # Global exception filter (uniform error format)
    types/                      # Shared response/error types

  infrastructure/
    database/                   # PrismaService/PrismaModule (connect/disconnect lifecycle)
    logging/                    # Pino configuration
    health/                     # Terminus health controller
    http/                       # Shared routing (prefix/versioning) + Swagger document builder,
                                 # reused identically by main.ts and openapi-generator.ts so the
                                 # generated contract always matches the real API surface

  generated/prisma/             # Prisma Client output (git-ignored, regenerated on install)

prisma/
  schema.prisma                 # Datasource + generator + the technical Ping model
  migrations/                   # SQL migration history
  seed.ts                       # Seed entrypoint (no-op for now)
```

`modules/` (the future home of domain modules, each optionally split into
`application/domain/infrastructure/presentation`) does not exist yet — it will be created once the
first real domain module is implemented, to avoid empty ceremonial folders.

## Key architectural decisions

- **Modular monolith**, not microservices. Domain modules will live under `src/modules/` and share
  the infrastructure in this repository.
- **Prisma 7 driver adapters**: `@prisma/adapter-pg` + `pg.Pool` are used instead of Prisma's
  built-in query engine. Prisma 7 no longer reads `DATABASE_URL` from the schema's `datasource`
  block for the client at runtime — connections are made explicit via an adapter. This is more
  explicit and testable, at the cost of one extra dependency (`pg`).
- **Generated Prisma Client lives under `src/generated/prisma`** (not `node_modules/.prisma` or a
  root-level folder) with `moduleFormat = "cjs"`. This keeps the whole compiled output under a
  single `rootDir` (`src`), which is what makes `dist/main.js` (not `dist/src/main.js`) work, and
  avoids ESM/CJS interop errors at runtime (`exports is not defined in ES module scope`), which is
  what happens if the client is generated with the new generator's default ESM `moduleFormat` in a
  CommonJS NestJS project.
- **UUIDs and timestamps**: all identifiers are `@id @default(uuid()) @db.Uuid`; `createdAt` /
  `updatedAt` are `@db.Timestamptz`, generated and updated by Prisma. This convention is expected
  to carry over to every future domain model.
- **`prisma.config.ts` is the source of truth for the Prisma CLI** (schema path, migrations path,
  seed command, datasource URL for Migrate/Studio) — this is required by Prisma 7, which moved CLI
  configuration out of `package.json`/schema and no longer auto-loads `.env`.
- **No `ts-node` for anything that imports the generated Prisma Client.** `ts-node`'s CommonJS
  loader cannot resolve the generated client's explicit `.js`-extension relative imports (an
  ESM-style pattern the new Prisma generator emits regardless of `moduleFormat`). Both
  `pnpm generate:openapi` and `pnpm db:seed` therefore compile with `tsc` first and run the plain
  compiled JS with `node`, the same way `start:prod` does — this was verified to work reliably,
  `ts-node` was not.
- **Zod over Joi** for environment validation: static type inference (`z.infer`) gives a typed
  `EnvConfig` for free, avoiding a hand-maintained interface kept in sync with a separate schema.

## Known non-blocking warning

On boot, Nest logs a `path-to-regexp` warning about the Swagger static-assets route
(`Unsupported route path: "/api/*"`), triggered internally by `@nestjs/swagger` when a global
prefix is combined with newer `path-to-regexp` versions used by Express 5. It is auto-converted
correctly and does not affect routing; it comes from the `@nestjs/swagger`/Express dependency
chain, not from application code.

## Next steps

- Design and implement the core domain: organizations, users, roles/permissions, authentication
  (Google OAuth/OIDC).
- Replace the technical `Ping` model with the real initial schema.
- Add unit/e2e test coverage alongside the first domain module.
- Create `src/modules/` once there is a real module to put in it.
