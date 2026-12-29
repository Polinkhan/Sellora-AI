#!/bin/bash
# Builds a release on your own computer, for a server without Docker. See docs/VPS.md.
#   deploy/vps/build.sh sellora.lunetsoft.com /tmp/release.tar.gz
# Works on a copy, so a running `pnpm dev` is left alone.
set -euo pipefail
DOMAIN=${1:?Usage: deploy/vps/build.sh <domain> <output.tar.gz>}
OUT=$(realpath -m "${2:?Usage: deploy/vps/build.sh <domain> <output.tar.gz>}")
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WORK=$(mktemp -d "${TMPDIR:-/tmp}/sellora-build.XXXXXX")
trap 'rm -rf "$WORK"' EXIT

mkdir "$WORK/src" "$WORK/release"
(cd "$ROOT" && git ls-files -coz --exclude-standard | while IFS= read -rd '' f; do [ -e "$f" ] && printf '%s\0' "$f"; done | tar --null -T - -cf -) | tar -xf - -C "$WORK/src"
cd "$WORK/src"
export CI=1 NEXT_TELEMETRY_DISABLED=1 TURBO_TELEMETRY_DISABLED=1
pnpm install --frozen-lockfile --prefer-offline
# Written into the pages, so each domain needs its own build.
NEXT_PUBLIC_API_URL=https://api.$DOMAIN \
NEXT_PUBLIC_CONSOLE_URL=https://app.$DOMAIN \
NEXT_PUBLIC_STOREFRONT_ROOT_DOMAIN=$DOMAIN \
NEXT_PUBLIC_STOREFRONT_PROTOCOL=https \
STOREFRONT_ROOT_DOMAIN=$DOMAIN \
NEXT_PUBLIC_TURNSTILE_SITE_KEY=${NEXT_PUBLIC_TURNSTILE_SITE_KEY:-} \
NEXT_PUBLIC_SUPPORT_EMAIL=${NEXT_PUBLIC_SUPPORT_EMAIL:-} \
NEXT_PUBLIC_SUPPORT_PHONE=${NEXT_PUBLIC_SUPPORT_PHONE:-} \
  pnpm turbo run build

# The websites: Next.js collects what each one needs.
for app in console admin storefront; do
  mkdir -p "$WORK/release/$app"
  cp -a "apps/$app/.next/standalone/." "$WORK/release/$app/"
  cp -a "apps/$app/.next/static" "$WORK/release/$app/apps/$app/.next/static"
  [ ! -d "apps/$app/public" ] || cp -a "apps/$app/public" "$WORK/release/$app/apps/$app/public"
done

# The API: compiled code and only the packages it runs with.
find . -name node_modules -type d -prune -exec rm -rf {} +
pnpm install --prod --frozen-lockfile --prefer-offline --filter @sellora/api...
pnpm --filter @sellora/db generate
mkdir -p "$WORK/release/api/apps" "$WORK/release/api/packages"
cp -a package.json pnpm-workspace.yaml node_modules "$WORK/release/api/"
cp -a packages/db packages/shared "$WORK/release/api/packages/"
rm -rf apps/api/src apps/api/test apps/api/.turbo
cp -a apps/api "$WORK/release/api/apps/"
cp deploy/vps/ecosystem.config.cjs deploy/vps/activate.sh "$WORK/release/"
printf '%s\n' "$DOMAIN" > "$WORK/release/DOMAIN"
tar -czf "$OUT" -C "$WORK/release" .
echo "Release for $DOMAIN: $OUT ($(du -h "$OUT" | cut -f1))"
