# Compose stacks

`docker-compose.dev.yml` is the daily driver (run via `pnpm bootstrap` from repo root).
Staging/prod compose files are stubs until ADR-001 (cloud choice) lands.

## Port registry (reserve here FIRST — PRD-03 §3 depends on these names)

| Service | Host port | Compose hostname | Notes |
|---|---|---|---|
| core-api | 3000 | core-api | NestJS hub (PRD-09) |
| wa-gateway | 3001 | wa-gateway | All Meta I/O (PRD-02) |
| model-router | 8080 | model-router | Tenant-runtime egress allow-list target |
| guardrail-engine | 8081 | guardrail-engine | RESERVED — lives inside core-api for MVP |
| retrieval-api | 8082 | retrieval-api | Tenant-runtime egress allow-list target |
| dashboard (dev) | 5173 | — | Vite dev server |
| admin-console (dev) | 5174 | — | Vite dev server |
| Postgres | 5432 (override `POSTGRES_PORT`) | postgres | |
| Redis | 6379 | redis | ACL users, `tenant:*` key patterns |
| Redpanda (Kafka) | 19092 external / 9092 internal | redpanda | 9 topics, keyed by tenant |
| Qdrant | 6333 | qdrant | Collection per tenant `t_{id}` |
| Neo4j | 7474 (http) / 7687 (bolt) | neo4j | `tenant_id` on every node/edge |

## Networks

```
eq_internal        app + data services (dev publishes ports to host for convenience)
eq_tenant_runtimes RESERVED (commented in dev compose): internal-only, no default
                   route; egress proxy allow-lists model-router:8080,
                   guardrail-engine:8081, retrieval-api:8082 (HRM-03).
```

## Event topics (FBK-01 — created idempotently by bootstrap.sh)

`msg.received` `msg.sent` `action.proposed` `action.decided` `action.executed`
`action.failed` `outcome.recorded` `tokens.metered` `sync.completed`

All payloads validate against `packages/shared-types/events/*.schema.json`;
`tenant_id` mandatory; producers key partitions by tenant for ordering.
