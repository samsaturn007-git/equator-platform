"""Celery application for knowledge ingestion (PRD-04).

Broker is Redis (MVP); a Temporal spike in Phase 0 decides ADR-006. Every task
is tenant-scoped: task payloads carry tenant_id and writers use per-tenant
stores (Qdrant collection t_{id}, Neo4j tenant_id property, Postgres RLS).
"""

import os

from celery import Celery

broker_url = os.environ.get("REDIS_URL", "redis://127.0.0.1:6379/0")

app = Celery("equator_ingestion", broker=broker_url)
app.conf.update(
    task_default_queue="ingestion",
    task_serializer="json",
    accept_content=["json"],
    broker_connection_retry_on_startup=True,
)
