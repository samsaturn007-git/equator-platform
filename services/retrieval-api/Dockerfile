# Build context = repo root
FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/
WORKDIR /app
COPY services/retrieval-api/ .
RUN uv sync --frozen --no-dev
EXPOSE 8082
CMD ["uv", "run", "--no-dev", "uvicorn", "retrieval_api.main:app", "--host", "0.0.0.0", "--port", "8082"]
