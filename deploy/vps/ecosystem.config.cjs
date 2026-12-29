/** The five programs of Sellora AI under PM2. All listen on this machine only; Nginx is the door. */
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { parseEnv } = require('node:util');

const home = join(process.env.HOME, 'apps/sellora');
// Always through the link, so a reload picks up the new release.
const current = join(home, 'current');
const settings = parseEnv(readFileSync(join(home, 'shared/.env'), 'utf8'));
const domain = readFileSync(join(current, 'DOMAIN'), 'utf8').trim();
const API = 4100;

const program = (name, cwd, script, env, megabytes) => ({
  name: `sellora-${name}`,
  cwd: join(current, cwd),
  script,
  env: { NODE_ENV: 'production', ...env },
  max_memory_restart: `${megabytes}M`,
  exp_backoff_restart_delay: 200,
  kill_timeout: 10_000,
  time: true,
});
// Not 127.0.0.1: Next.js turns that into localhost, and then takes the storefront's own address for another website.
// The flag makes localhost mean 127.0.0.1.
const website = (name, port, env = {}) => ({
  ...program(name, `${name}/apps/${name}`, 'server.js', { HOSTNAME: 'localhost', PORT: port, NEXT_TELEMETRY_DISABLED: '1', ...env }, 400),
  node_args: '--dns-result-order=ipv4first',
});
const api = {
  ...settings,
  API_HOST: '127.0.0.1',
  API_PORT: API,
  API_PUBLIC_URL: `https://api.${domain}`,
  CONSOLE_URL: `https://app.${domain}`,
  ADMIN_URL: `https://admin.${domain}`,
  STOREFRONT_ROOT_DOMAIN: domain,
  MEDIA_PUBLIC_URL: settings.MEDIA_PUBLIC_URL || `https://api.${domain}/v1/media`,
  MEDIA_DIR: join(home, 'shared/media'),
  // Nginx.
  TRUST_PROXY: '1',
  RUN_JOBS: 'false',
};

module.exports = {
  apps: [
    program('api', 'api/apps/api', 'dist/main.js', api, 700),
    program('worker', 'api/apps/api', 'dist/worker.js', api, 700),
    website('console', 4101),
    website('admin', 4102),
    website('storefront', 4103, { STOREFRONT_ROOT_DOMAIN: domain, API_INTERNAL_URL: `http://127.0.0.1:${API}` }),
  ],
};
