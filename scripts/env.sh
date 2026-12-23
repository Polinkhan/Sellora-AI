# Sourced by the root package.json scripts: loads .env when it exists.
# CI and production have no .env and set real environment variables instead.
if [ -f .env ]; then
  set -a
  . ./.env
  set +a
fi
