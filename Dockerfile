# syntax=docker/dockerfile:1
# One image per app, built from the monorepo. See docs/DEPLOY.md.
#   docker build --build-arg APP=api -t sellora/api .
#   docker build --build-arg APP=console --build-arg DOMAIN=example.com -t sellora/console .     (also admin and storefront)
# The api image also runs the background jobs (`node dist/worker.js`) and the database migrations.
ARG NODE_VERSION=22
ARG APP

FROM node:${NODE_VERSION}-alpine AS base
RUN apk add --no-cache openssl && corepack enable
WORKDIR /repo

FROM base AS build
ARG APP
# Next.js writes these addresses into the pages, so each environment needs its own web images.
ARG DOMAIN=""
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY="" NEXT_PUBLIC_SUPPORT_EMAIL="" NEXT_PUBLIC_SUPPORT_PHONE=""
ENV NEXT_TELEMETRY_DISABLED=1 TURBO_TELEMETRY_DISABLED=1 CI=1
COPY . .
RUN [ "$APP" = api ] || [ -n "$DOMAIN" ] || { echo "Set --build-arg DOMAIN=<your domain>"; exit 1; }
RUN --mount=type=cache,id=pnpm,target=/pnpm-store pnpm install --frozen-lockfile --store-dir /pnpm-store
RUN NEXT_PUBLIC_API_URL=https://api.$DOMAIN \
    NEXT_PUBLIC_CONSOLE_URL=https://app.$DOMAIN \
    NEXT_PUBLIC_STOREFRONT_ROOT_DOMAIN=$DOMAIN \
    NEXT_PUBLIC_STOREFRONT_PROTOCOL=https \
    STOREFRONT_ROOT_DOMAIN=$DOMAIN \
    pnpm turbo run build --filter=@sellora/${APP}...

# The API: compiled code and only the packages it runs with.
FROM build AS api-files
RUN --mount=type=cache,id=pnpm,target=/pnpm-store \
    find . -name node_modules -type d -prune -exec rm -rf {} + \
 && pnpm install --prod --frozen-lockfile --store-dir /pnpm-store --filter @sellora/api... \
 && pnpm --filter @sellora/db generate \
 && mkdir -p apps/api/.data \
 && rm -rf apps/console apps/admin apps/storefront packages/ui apps/api/src apps/api/test docs deploy

FROM base AS run-api
ENV NODE_ENV=production
COPY --from=api-files --chown=node:node /repo /repo
WORKDIR /repo/apps/api
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]

# The websites: Next.js collects what each one needs in .next/standalone.
FROM build AS web-files
RUN mkdir /out && [ "$APP" = api ] || { cp -r apps/$APP/.next/standalone/. /out && cp -r apps/$APP/.next/static /out/apps/$APP/.next/static && ln -s apps/$APP/server.js /out/start.js; }

FROM node:${NODE_VERSION}-alpine AS run-web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /srv
COPY --from=web-files --chown=node:node /out /srv
USER node
EXPOSE 3000
CMD ["node", "start.js"]

FROM run-web AS run-console
FROM run-web AS run-admin
FROM run-web AS run-storefront
FROM run-${APP}
