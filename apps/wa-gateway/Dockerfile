# Build context = repo root
FROM node:22-slim AS build
RUN corepack enable
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter @equator/wa-gateway...
RUN pnpm turbo run build --filter=@equator/wa-gateway

FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /repo
COPY --from=build /repo .
USER node
CMD ["node", "apps/wa-gateway/dist/main.js"]
