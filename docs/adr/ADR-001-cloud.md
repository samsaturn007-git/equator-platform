# ADR-001 — Cloud & region choice

**Status:** OPEN — decide Week 1 (PRD-01 §3.1)
**Decision owner:** Founder + E1

## Options

| Option | Pros | Cons |
|---|---|---|
| AWS ap-south-1 (Mumbai) | Data-locality from day 1 (Technical PRD §11: customer data stays in-region once real tenants onboard); managed snapshots; easy Meta/Razorpay latency | ~2–3× Hetzner cost (₹15–30k/mo budget) |
| Hetzner (EU) + Cloudflare | Cheapest; great VMs | EU hosting acceptable only for the infra-only period — **must migrate before real tenant data lands** |

## Target shape (either way)

- `app-1`: 8 vCPU / 16 GB — gateway, core-api, dashboard, router, connectors, per-tenant Hermes containers (~0.5 vCPU/1 GB each; 10 tenants fits).
- `data-1`: 4 vCPU / 16 GB / 200 GB SSD — Postgres, Redis, Qdrant, Neo4j, Redpanda.
- Hard rule: no shared databases across environments (separate VMs or at minimum separate compose projects + volumes + credentials).

## Decision

_Pending. Record the choice, date, and who decided here; the constraint is that all customer data is in-region (India) before the first real tenant onboards._
