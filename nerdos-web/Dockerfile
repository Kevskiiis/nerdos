# syntax=docker/dockerfile:1

FROM node:25-alpine@sha256:bdf2cca6fe3dabd014ea60163eca3f0f7015fbd5c7ee1b0e9ccb4ced6eb02ef4 AS dependencies
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@12.23.0 --activate
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=nerdos-web-pnpm,target=/pnpm/store \
    --mount=type=secret,id=npmrc,target=/root/.npmrc,required=false \
    pnpm install --frozen-lockfile --store-dir=/pnpm/store

FROM dependencies AS build
WORKDIR /app
COPY index.html vite.config.ts tsconfig*.json ./
COPY src ./src
COPY public ./public
ARG VITE_API_BASE_URL
RUN node -e 'const value = process.env.VITE_API_BASE_URL; try { const url = new URL(value); if (!value || !["http:", "https:"].includes(url.protocol)) throw new Error(); } catch { console.error("VITE_API_BASE_URL must be an absolute HTTP or HTTPS URL."); process.exit(1); }' \
    && pnpm run build

FROM nginxinc/nginx-unprivileged:1.29-alpine@sha256:0c79d56aee561a1d81c63f00eee5fb5fe29279560cdc55e91425133104c7fbe6 AS runtime
WORKDIR /usr/share/nginx/html
COPY --link nginx.conf /etc/nginx/conf.d/default.conf
COPY --link --from=build /app/dist/ ./
USER 101:101
EXPOSE 8080
