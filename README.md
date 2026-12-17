# Equator Platform

A multi-tenant backend for WhatsApp customer support. The product goal is for a shop owner to review a proposed reply before it reaches the customer. The engineering question is how to keep the conversation, retrieved knowledge and approval tied to the same business.

## Trace the trust boundary

| Start here | What to look for |
| --- | --- |
| [WhatsApp gateway](apps/wa-gateway/src/) | How incoming messages enter the system and where provider-specific handling belongs |
| [Core API](apps/core-api/src/) | How the API assembles the business services |
| [Infrastructure](infra/) | How the development stack and seed data are brought up |

After bootstrapping the development environment, run `pnpm test:isolation` with the stack running. The two seeded businesses give the tests distinct tenants to check. Read the [tenancy contract](#tenancy-contract) alongside the results.

The [product plans](https://github.com/samsaturn007-git/equator-packs/tree/main/00-company/prds) describe the intended service boundaries. The owner dashboard is currently a localized shell with planned workflows marked in the UI.

## Prerequisites

- Node 22 + corepack (`corepack enable` — activates pnpm 10)
- A Docker runtime — **OrbStack recommended** on Apple Silicon (stack needs ~5–6 GB)
- `brew install gitleaks dbmate uv`

## Quickstart

```bash
cp .env.example .env
pnpm install
pnpm bootstrap        # compose up --wait → migrations → seed (prints elapsed time)
```

Target: working stack + seeded tenants ("Cafe Aroma", "Style Studio") in **< 15 min** (PRD-01 acceptance; first run adds image pulls).

Useful commands:

```bash
pnpm ci               # lint + typecheck + test + build (what CI runs)
pnpm test:isolation   # tenant-isolation suite against the live stack (SEC gate)
pnpm compose:reset    # tear down stack including volumes
pnpm db:new <name>    # new dbmate migration
```

## Service map and target responsibilities

| Path | What | PRD |
|---|---|---|
| `apps/core-api` | NestJS hub: auth, tenants, approvals, conversations, SSE | 09 |
| `apps/wa-gateway` | Fastify, all Meta WhatsApp I/O | 02 |
| `apps/model-router` | Fastify, OpenAI-compatible LLM proxy `:8080` | 03 |
| `apps/dashboard` | React 18 + Vite owner dashboard | 05 |
| `apps/admin-console` | Internal concierge cockpit | 05, 11 |
| `services/ingestion` | Python/Celery knowledge ingestion | 04 |
| `services/retrieval-api` | Python/FastAPI `:8082`, only door to knowledge | 04 |
| `services/eval-harness` | Python eval runner (CI gate from Week 11) | 07 |
| `packages/shared-types` | Tenancy primitives + event zod schemas → JSON Schemas | 01, 07 |
| `packages/config` | zod-validated env loading (Infisical-shaped) | 01, 08 |
| `packages/tool-contracts` | Typed tool JSON Schemas (arrives Week 9) | 06 |
| `infra/` | compose stacks, dbmate migrations, scripts | 01 |
| `tests/isolation` | Cross-tenant leakage suite — CI-enforced | 01 §8 |

Reserved ports: core-api `:3000`, wa-gateway `:3001`, model-router `:8080`, guardrail-engine `:8081` (in core-api for MVP), retrieval-api `:8082`. See `infra/compose/README.md`.

## Tenancy contract

1. Every row/vector/node/key/log line carries `tenant_id`; no API path returns data without a tenant scope from auth (`tid` JWT claim).
2. One Hermes container per tenant.
3. Qdrant: collection per tenant. Neo4j: `tenant_id` on every node/edge. Postgres: RLS on every tenant table.
4. Per-tenant secrets only in Infisical (`/tenants/{id}/…`); gitleaks blocks committed secrets.
5. Any tenant must be exportable to a dedicated stack later (`--dedicated` hooks).

Nothing customer-facing ships without the isolation suite and (from Week 11) the eval gate green in CI.
