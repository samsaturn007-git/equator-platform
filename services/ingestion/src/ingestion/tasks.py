"""Ingestion tasks — v0 smoke only.

Week 6 (PRD-04): website scrape + menu CSV ingestion with sync watermarks,
emitting sync.completed events.
"""

from ingestion.celery_app import app


@app.task(name="ingestion.ping")
def ping() -> str:
    return "pong"
