# Build context = repo root (see .github/workflows/ci.yml docker-images job)
FROM node:22-slim AS build
RUN corepack enable
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter @equator/core-api...
RUN pnpm turbo run build --filter=@equator/core-api

FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /repo
COPY --from=build /repo .
USER node
CMD ["node", "apps/core-api/dist/main.js"]
