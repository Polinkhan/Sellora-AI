# One image per app, built from the monorepo:
#   docker build --build-arg APP=api -t sellora-api .
#   (background jobs: the same api image, started with `pnpm start:worker`)
#   docker build --build-arg APP=console -t sellora-console .
#   docker build --build-arg APP=admin -t sellora-admin .
#   docker build --build-arg APP=storefront -t sellora-storefront .
# Simple and reliable for staging. Slimming the image (pnpm deploy / Next standalone) is a later step.
ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-alpine
ARG APP
RUN corepack enable
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile \
 && pnpm turbo run build --filter=@sellora/${APP}... \
 && chown -R node:node /repo
ENV NODE_ENV=production
WORKDIR /repo/apps/${APP}
USER node
CMD ["pnpm", "start"]
