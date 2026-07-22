"""Retrieval API skeleton (KNW-08).

The ONLY door to the knowledge layer: Hermes, core-api, and the eval harness
all call POST /v1/retrieve — nothing else queries Qdrant/Neo4j directly.
Listens on :8082, one of the three hosts on the tenant-runtime egress
allow-list (HRM-03). Hybrid search (vector + keyword + graph expansion)
lands Weeks 7–12 (PRD-04); this reserves the contract.
"""

from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI(title="Equator Retrieval API", version="0.1.0")


class RetrieveRequest(BaseModel):
    tenant_id: str = Field(description="Tenant scope — mandatory on every request (SEC-01)")
    query: str
    top_k: int = 8


class Chunk(BaseModel):
    text: str
    source: str
    score: float


class RetrieveResponse(BaseModel):
    chunks: list[Chunk]
    entities: list[dict[str, str]]
    confidence: float


@app.get("/healthz")
def healthz() -> dict[str, object]:
    return {"ok": True, "service": "retrieval-api"}


@app.post("/v1/retrieve")
def retrieve(req: RetrieveRequest) -> RetrieveResponse:
    # TODO(KNW-05..08, Weeks 7-12): tenant-filtered Qdrant search (collection
    # t_{tenant_id}), Postgres FTS keyword arm, RRF fusion, graph expansion.
    _ = req
    return RetrieveResponse(chunks=[], entities=[], confidence=0.0)
