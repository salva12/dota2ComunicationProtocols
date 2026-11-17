# Dota API Playground

A PostgreSQL-backed Dota 2 hero catalog exposed through REST, GraphQL and gRPC. All three interfaces call the same application service and return the same domain data; recommendation content is clearly labeled as community/demo data and is **not official Valve advice**.

## Run the complete stack

Docker and Docker Compose are the only local prerequisites:

```sh
docker compose up --build
```

Compose starts PostgreSQL, waits for its health check, applies Prisma migrations, seeds three representative heroes and then starts the APIs and portal. The database uses a named volume and the APIs share an internal Docker network.

Open the **Developer Portal** at <http://localhost:8080>.

| Service | Local URL / address |
| --- | --- |
| Developer Portal | <http://localhost:8080> |
| REST Swagger UI | <http://localhost:3001/docs> |
| REST OpenAPI JSON | <http://localhost:3001/openapi.json> |
| GraphiQL | <http://localhost:3002/> |
| GraphQL endpoint | <http://localhost:3002/graphql> |
| gRPC | `localhost:50051` |
| PostgreSQL | `localhost:5433` |

PostgreSQL is published on loopback only, so it is reachable from your machine but not exposed to your LAN. Connect from a database client with host `127.0.0.1`, port `5433`, database `dota`, user `dota`, and password `dota-local-only`. Or use `docker compose exec postgres psql -U dota -d dota`.

The host database port defaults to `5433` to avoid conflicts with any existing local PostgreSQL service; change `POSTGRES_PORT` in `.env` if needed. The compose file has demo-only local database defaults. Override `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, or `LOG_LEVEL` in a local `.env` file as needed. Do not use the example password outside local development.

To stop the services, run `docker compose down`. The named database volume is retained; `docker compose down -v` removes that data.

## Try the APIs

### REST

```sh
curl http://localhost:3001/api/v1/heroes
curl http://localhost:3001/api/v1/heroes/2
```

The catalog endpoint returns `{ "data": [ ... ] }`; the single-hero endpoint returns `{ "data": { ... } }`. Both include biography, base stats, abilities, talents, recommended skill build, categorized item builds and gameplay guide.

### GraphQL

```graphql
query {
  hero(id: 2) {
    id
    name
    primaryAttribute
    abilities { name damageType cooldown }
    builds { phase items { name quantity } }
    recommendationSource
  }
}
```

Send this query to `http://localhost:3002/graphql` or use GraphiQL at the service root.

### gRPC

The service definition is [hero_catalog.proto](./contracts/protobuf/hero_catalog.proto). With `grpcurl` installed:

```sh
grpcurl -plaintext localhost:50051 list
grpcurl -plaintext -d '{}' localhost:50051 \
  dota.heroes.v1.HeroCatalog/GetHeroes
grpcurl -plaintext -d '{"id":2}' localhost:50051 \
  dota.heroes.v1.HeroCatalog/GetHero
```

The local server enables gRPC reflection. `GetHeroes` returns the complete catalog; `GetHero` returns one hero by ID. Both are unary RPC methods.

## Compare protocols in the portal

Open <http://localhost:8080>, choose a seeded hero, then run one request or **Compare all**. The playground issues the same single-hero lookup through each protocol and shows the response preview, browser round-trip time and response size.

- REST uses `GET /api/v1/heroes/{id}` and returns JSON.
- GraphQL calls `hero(id: Int!)` and requests the same hero fields.
- gRPC calls the native `HeroCatalog/GetHero` Protobuf RPC. Since browsers cannot call native gRPC directly, the portal sends the request through an internal same-origin relay. The relay times the gRPC request and reports the actual encoded Protobuf response size; it does not replace the RPC with REST.

Browser round-trip numbers include local browser/network overhead and are useful for this hands-on comparison, not a general benchmark. REST and GraphQL sizes are their JSON response bodies; gRPC size is its Protobuf response bytes, so it excludes the relay's JSON wrapper.

## Architecture

```text
REST (Fastify + OpenAPI) ─────┐
GraphQL (Apollo Server) ──────┼── HeroCatalogService ── HeroRepository ── Prisma ── PostgreSQL
gRPC (grpc-js + Protobuf) ────┘
```

- `packages/core/src/domain`: protocol-independent hero and guide types.
- `packages/core/src/application`: the shared catalog use case and repository port.
- `packages/core/src/infrastructure`: Prisma repository and client.
- `packages/core/prisma`: relational schema, checked-in SQL migration and idempotent demo seed.
- `apps/rest-api`, `apps/graphql-api`, `apps/grpc-api`: presentation adapters; no protocol owns business rules.
- `apps/developer-portal`: interactive protocol comparison playground.
- `contracts/protobuf`: gRPC contract.
- `docker`: API and portal images plus portal web-server configuration.

The relational model includes heroes, base stats, reusable abilities and their ordered hero association, talents, hero roles, phase-specific builds and ordered build items. Foreign keys cascade on hero deletion; indexes support catalog and relation lookups. Each hero catalog request loads nested relations in one Prisma query to avoid GraphQL N+1 access.

Seeded recommendations include the guide patch and source label, “Community demo guide; not an official Valve recommendation”. The application has no runtime dependency on an external Dota data API. Hero and ability artwork URLs point to the public Steam CDN.

## Local development

For running services directly on the host, use Node.js 22.12+ and a PostgreSQL 16 instance. Copy `.env.example` to `.env`, install dependencies and initialize the database:

```sh
npm install
npm run db:setup
npm run dev
```

`npm run dev` starts all three APIs; the portal remains available through its container or can be served as static files from `apps/developer-portal`. `DATABASE_URL` must be set for local API execution. The gRPC API also starts an internal HTTP relay on port `50052` for the browser playground; the relay calls the native gRPC service on port `50051`.

Root scripts:

| Command | Purpose |
| --- | --- |
| `npm run build` | Generate Prisma Client and build all workspaces |
| `npm run test` | Run unit, PostgreSQL repository and cross-protocol integration tests |
| `npm run test:unit` | Run the DB-independent application service tests |
| `npm run test:integration` | Run PostgreSQL and protocol parity integration tests |
| `npm run lint` | Lint TypeScript and JavaScript sources |
| `npm run typecheck` | Type-check the root and all workspaces |
| `npm run dev` | Start the REST, GraphQL and gRPC APIs in watch mode |
| `npm run db:generate` | Generate Prisma Client |
| `npm run db:migrate` | Apply checked-in Prisma migrations |
| `npm run db:seed` | Insert/update the representative demo catalog |
| `npm run db:setup` | Generate, migrate and seed the local database |
| `npm run db -- --help` | Run Prisma CLI commands |

Tests besides `test:unit` expect a migrated and seeded PostgreSQL database at `DATABASE_URL`. `npm test` exercises the three running protocol adapters against the real repository and compares a full hero response across REST, GraphQL and gRPC.

## Database and seed data

The seed contains Axe, Crystal Maiden and Juggernaut with base statistics, four abilities, talent data, skill progression, strategies, gameplay tips, and builds for starting, early game, core, situational and late game. The seed can be run repeatedly without duplicating its records.

The schema and migrations live under `packages/core/prisma`. Compose's `db-init` service performs migration and seed as a startup prerequisite; application containers do not race the database schema.

## Containers and CI

`docker/api.Dockerfile` builds the shared API workspace image; Compose runs the appropriate application command in each container. The developer portal uses its own Nginx image and serves the `.proto` contract. Health checks gate startup, PostgreSQL persists in `postgres-data`, and no cloud credentials or host-installed Node/PostgreSQL are required for the container workflow.

GitHub Actions runs dependency installation, lint, type checking, PostgreSQL migration/seed, unit and integration tests, and workspace builds using a PostgreSQL service container.
