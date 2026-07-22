# Build context = repo root
FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/
WORKDIR /app
COPY services/eval-harness/ .
RUN uv sync --frozen --no-dev
CMD ["uv", "run", "--no-dev", "python", "-m", "eval_harness.cli", "run"]
