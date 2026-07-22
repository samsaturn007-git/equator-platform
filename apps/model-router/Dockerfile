# Build context = repo root
FROM node:22-slim AS build
RUN corepack enable
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter @equator/model-router...
RUN pnpm turbo run build --filter=@equator/model-router

FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /repo
COPY --from=build /repo .
USER node
CMD ["node", "apps/model-router/dist/main.js"]
