# Build context = repo root
FROM node:22-slim AS build
RUN corepack enable
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter @equator/dashboard...
RUN pnpm turbo run build --filter=@equator/dashboard

FROM nginx:alpine
COPY --from=build /repo/apps/dashboard/dist /usr/share/nginx/html
