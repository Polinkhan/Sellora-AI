#!/bin/bash
# Runs on the server: makes an unpacked release the live one.
#   ~/apps/sellora/releases/<name>/activate.sh
# Changes the database first. When the new release doesn't answer, the one before comes back.
set -euo pipefail
RELEASE=$(cd "$(dirname "$0")" && pwd)
HOME_DIR=$HOME/apps/sellora
export PATH=$HOME/.local/node/bin:$PATH
ENV_FILE=$HOME_DIR/shared/.env
if grep -q CHANGE_ME "$ENV_FILE"; then
  echo "Fill in the CHANGE_ME values in $ENV_FILE first."; exit 1
fi
BEFORE=$(readlink -e "$HOME_DIR/current" || true)

(set -a; . "$ENV_FILE"; set +a; cd "$RELEASE/api/packages/db" && node_modules/.bin/prisma migrate deploy)

start() {
  ln -sfn "$1" "$HOME_DIR/current.new" && mv -T "$HOME_DIR/current.new" "$HOME_DIR/current"
  # Into a file: PM2 stays in the background and would keep this script's output open.
  pm2 startOrReload "$HOME_DIR/current/ecosystem.config.cjs" --update-env >"$HOME_DIR/pm2.out" 2>&1 </dev/null || { cat "$HOME_DIR/pm2.out"; return 1; }
}
healthy() {
  local domain; domain=$(cat "$HOME_DIR/current/DOMAIN")
  for _ in $(seq 20); do
    if curl -sf -m 3 http://127.0.0.1:4100/v1/health >/dev/null &&
      curl -sf -m 5 -o /dev/null http://127.0.0.1:4101/signup &&
      curl -sf -m 5 -o /dev/null http://127.0.0.1:4102/login &&
      curl -sf -m 5 -o /dev/null -H "Host: $domain" -H 'X-Forwarded-Proto: https' http://127.0.0.1:4103/; then return 0; fi
    sleep 1
  done
  return 1
}
if ! start "$RELEASE" || ! healthy; then
  echo "The new release doesn't answer. Look at: pm2 logs --lines 50"
  if [ -n "$BEFORE" ] && [ -d "$BEFORE" ] && [ "$BEFORE" != "$RELEASE" ]; then start "$BEFORE" && echo "The release before is back."; fi
  exit 1
fi
pm2 save >/dev/null 2>&1
# The last three stay, to go back to by running their activate.sh.
ls -1dt "$HOME_DIR"/releases/*/ | tail -n +4 | xargs -r rm -rf
echo "Live: $(basename "$RELEASE")"
