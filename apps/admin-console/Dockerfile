# Build context = repo root
FROM node:22-slim AS build
RUN corepack enable
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter @equator/admin-console...
RUN pnpm turbo run build --filter=@equator/admin-console

FROM nginx:alpine
COPY --from=build /repo/apps/admin-console/dist /usr/share/nginx/html
