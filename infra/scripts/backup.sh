#!/usr/bin/env bash
# Nightly backup (PRD-01 §10) — v0: Postgres only.
# TODO(Week 5-6): Neo4j dump, Qdrant snapshot, tenant Hermes volumes; encrypt
# client-side (age/gpg) BEFORE upload to object storage; 30-day retention.
# Targets: RPO 24h, RTO 4h. Monthly restore drill on staging (restore.sh).
set -euo pipefail

COMPOSE_FILE="$(dirname "$0")/../compose/docker-compose.dev.yml"
OUT_DIR="${BACKUP_DIR:-./backups}"
mkdir -p "$OUT_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"

docker compose -f "$COMPOSE_FILE" exec -T postgres \
  pg_dump -U postgres equator_dev | gzip > "$OUT_DIR/pg-equator_dev-$STAMP.sql.gz"

echo "Backup written: $OUT_DIR/pg-equator_dev-$STAMP.sql.gz"
