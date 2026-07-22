# ADR-000 — Foundation tooling choices

**Status:** Accepted · 2026-07-22
**Context:** PRD-01 offers options at several points; these are the locked choices for the MVP foundation and the reasoning. Deviations from PRD text are flagged.

| Area | Choice | Rationale |
|---|---|---|
| Monorepo orchestrator | Turborepo (not Nx) | Simplest, pnpm-native; Python services join via thin package.json wrappers so `turbo run lint/test/build` is uniform. |
| Package manager | pnpm 10 via corepack | `onlyBuiltDependencies` allowlist required (pnpm 10 blocks postinstall by default). |
| Migrations | dbmate (not Prisma Migrate) | Schema is RLS/roles/GRANT/trigger-heavy raw SQL; Prisma's diffing fights hand-written policies. Plain up/down SQL runs identically on laptops and CI. |
| Test runner | Vitest everywhere, incl. NestJS via `unplugin-swc` | One runner repo-wide. Fallback if decorator metadata proves flaky: Jest in core-api only. |
| Python | uv-managed venvs pinned to 3.12 | PRD mandates 3.12; system Python (3.14) is never invoked directly — everything goes through `uv run`. |
| UUIDs | UUIDv7 generated app-side (`uuidv7` npm / `uuid6` PyPI) | **Deviation:** Postgres 16 has no native `uuidv7()`; app-side generation preserves sortable-ID intent; `gen_random_uuid()` remains the DB-side fallback default. |
| RLS policy form | `tenant_id = current_setting('app.tenant_id', true)::uuid` + `FORCE ROW LEVEL SECURITY` + `WITH CHECK` | **Deviation from PRD §5.1 snippet (safety-positive):** soft-form `current_setting` fails closed (unset → zero rows, not a 500); FORCE stops owner bypass; WITH CHECK stops cross-tenant writes. |
| guardrail-engine | Inside core-api for MVP | PRD-01 §4 explicitly allows this; port 8081 stays reserved for the split. |
| wa-gateway framework | Fastify | PRD-02 needs raw-body access for `X-Hub-Signature-256` HMAC verification. |
| Secrets | Env-var contract via `@equator/config` (zod-validated); dev = `.env`, staging/prod = `infisical run --` injection | No runtime Infisical SDK dependency; path convention `/platform/*`, `/tenants/{tenant_id}/*`. |
| Event schemas | zod source of truth → generated JSON Schemas committed under `packages/shared-types/events/`, drift-checked in CI | Single source of truth; satisfies PRD-07's "JSON Schemas in shared-types/events". |
| Dashboard styling | Tailwind v4 (Vite plugin) + shadcn/ui conventions | If v4 churn bites, pin Tailwind 3.4 and move on — dashboard is a shell in this slice. |
