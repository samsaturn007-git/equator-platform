# Build context = repo root
FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/
WORKDIR /app
COPY services/ingestion/ .
RUN uv sync --frozen --no-dev
CMD ["uv", "run", "--no-dev", "celery", "-A", "ingestion.celery_app", "worker", "--loglevel=info"]
