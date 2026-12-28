# Stage 1: Build
# node:22 — pnpm 10+ requires Node >= 22.13
FROM node:22-slim AS build
RUN corepack enable && corepack prepare pnpm@10 --activate

WORKDIR /app

# Dependencies first, so this layer caches across content-only changes
COPY elyesghazel-site/package.json elyesghazel-site/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# Shared design tokens and fonts, imported by src/styles.css as ../../design
COPY design/ /design/
COPY elyesghazel-site/ ./
RUN pnpm build

# Stage 2: Production
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
