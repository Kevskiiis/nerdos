# syntax=docker/dockerfile:1

FROM node:24-alpine@sha256:da569d43a16b0fb87cfd57abdbf55e8bf7175a19683ebca4328bbddb68061a4c AS dependencies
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

FROM nginxinc/nginx-unprivileged:1.31-alpine@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e AS runtime
WORKDIR /usr/share/nginx/html
COPY --link nginx.conf /etc/nginx/conf.d/default.conf
COPY --link --from=build /app/dist/ ./
USER 101:101
EXPOSE 8080
