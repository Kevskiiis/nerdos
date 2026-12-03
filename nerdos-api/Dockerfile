# syntax=docker/dockerfile:1

FROM node:22-alpine@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a AS base
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@12.23.0 --activate

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=nerdos-api-pnpm,target=/pnpm/store \
    --mount=type=secret,id=npmrc,target=/root/.npmrc,required=false \
    pnpm install --frozen-lockfile --store-dir=/pnpm/store

FROM base AS production-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=nerdos-api-pnpm,target=/pnpm/store \
    --mount=type=secret,id=npmrc,target=/root/.npmrc,required=false \
    pnpm install --prod --frozen-lockfile --store-dir=/pnpm/store

FROM deps AS build
COPY tsconfig.json ./
COPY src ./src
RUN pnpm run build

FROM node:22-alpine@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a AS runner
WORKDIR /app
ARG APP_VERSION=""
ARG GIT_SHA=""
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    APP_VERSION=${APP_VERSION} \
    GIT_SHA=${GIT_SHA}
LABEL org.opencontainers.image.version=${APP_VERSION} \
      org.opencontainers.image.revision=${GIT_SHA}
RUN addgroup -S -g 1001 fastify && adduser -S -u 1001 -G fastify fastify
COPY --link --from=production-deps --chown=1001:1001 /app/package.json ./package.json
COPY --link --from=production-deps --chown=1001:1001 /app/node_modules ./node_modules
COPY --link --from=build --chown=1001:1001 /app/dist ./dist
USER 1001:1001
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "require('node:http').get('http://127.0.0.1:3000/health/live', (res) => { res.resume(); process.exitCode = res.statusCode === 200 ? 0 : 1; }).on('error', () => { process.exitCode = 1; });"
CMD ["node", "dist/server.js"]
