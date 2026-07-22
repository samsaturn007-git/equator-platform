#!/usr/bin/env bash
# One command from clean checkout to working stack + seeded tenants.
# PRD-01 acceptance: < 15 min for a new engineer (first run adds image pulls).
set -euo pipefail

START=$(date +%s)
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
COMPOSE="docker compose -f infra/compose/docker-compose.dev.yml"

# ── env ──────────────────────────────────────────────────────────────────
if [ ! -f .env ]; then
  cp .env.example .env
  echo "→ Created .env from .env.example"
fi
set -a; . ./.env; set +a

# ── preflight ────────────────────────────────────────────────────────────
command -v docker >/dev/null 2>&1 || { echo "ERROR: docker not found"; exit 1; }
docker info >/dev/null 2>&1 || {
  echo "ERROR: Docker daemon not running. Start OrbStack / Docker Desktop / colima and retry."; exit 1; }
command -v dbmate >/dev/null 2>&1 || { echo "ERROR: dbmate not found (brew install dbmate)"; exit 1; }

PG_PORT="${POSTGRES_PORT:-5432}"
if lsof -iTCP:"$PG_PORT" -sTCP:LISTEN >/dev/null 2>&1 && ! $COMPOSE ps postgres 2>/dev/null | grep -q Up; then
  echo "WARN: port $PG_PORT already in use by another process — set POSTGRES_PORT in .env if this isn't ours."
fi

# ── stack ────────────────────────────────────────────────────────────────
echo "→ Starting dev stack (postgres, redis, redpanda, qdrant, neo4j)…"
$COMPOSE up -d --wait

# ── event topics (FBK-01, idempotent) ────────────────────────────────────
echo "→ Ensuring Redpanda topics…"
for t in msg.received msg.sent action.proposed action.decided action.executed \
         action.failed outcome.recorded tokens.metered sync.completed; do
  $COMPOSE exec -T redpanda rpk topic create "$t" -p 3 -r 1 >/dev/null 2>&1 || true
done

# ── migrations ───────────────────────────────────────────────────────────
echo "→ Running migrations…"
dbmate --migrations-dir infra/migrations --no-dump-schema up

# ── role passwords (dev only — staging/prod come from Infisical) ─────────
echo "→ Setting dev role passwords…"
$COMPOSE exec -T postgres psql -U postgres -d equator_dev -v ON_ERROR_STOP=1 >/dev/null <<'SQL'
ALTER ROLE app_user PASSWORD 'app_user_dev_pw';
ALTER ROLE wa_gateway_user PASSWORD 'wa_gateway_dev_pw';
ALTER ROLE retrieval_user PASSWORD 'retrieval_dev_pw';
ALTER ROLE ingestion_user PASSWORD 'ingestion_dev_pw';
ALTER ROLE service_role PASSWORD 'service_role_dev_pw';
SQL

# ── seed ─────────────────────────────────────────────────────────────────
echo "→ Seeding tenants…"
pnpm exec tsx infra/scripts/seed.ts

ELAPSED=$(( $(date +%s) - START ))
echo ""
echo "✓ Bootstrap complete in ${ELAPSED}s ($(( ELAPSED / 60 ))m $(( ELAPSED % 60 ))s)"
echo "  Postgres  postgres://…@127.0.0.1:${PG_PORT}/equator_dev"
echo "  Redis     127.0.0.1:${REDIS_PORT:-6379}   Redpanda 127.0.0.1:19092"
echo "  Qdrant    http://127.0.0.1:6333          Neo4j    http://127.0.0.1:7474"
echo "  Next:     pnpm test:isolation   (SEC gate against the live stack)"
