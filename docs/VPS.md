# Sellora AI on a server without Docker

For a server that already runs other apps behind Nginx, with its own PostgreSQL and Redis. [DEPLOY.md](DEPLOY.md) is for a server of its own, with Docker, and explains every setting. The programs run under PM2 as a normal user, on 127.0.0.1:4100 to 4103.

| Address | Port | Program |
| --- | --- | --- |
| `api.<domain>` | 4100 | `sellora-api` |
| `app.<domain>` | 4101 | `sellora-console` |
| `admin.<domain>` | 4102 | `sellora-admin` |
| `<domain>`, `<shop>.<domain>` | 4103 | `sellora-storefront` |
| none | none | `sellora-worker`, the background jobs |

On the server, everything is in `~/apps/sellora`: `releases/`, `current` (the live one), `shared/.env` (settings and secrets) and `shared/media` (photos).

## A new version

```bash
deploy/vps/build.sh sellora.lunetsoft.com /tmp/release.tar.gz
scp /tmp/release.tar.gz <user>@<server>:apps/sellora/
ssh <user>@<server> 'cd ~/apps/sellora && n=$(date +%Y%m%d-%H%M) && mkdir releases/$n && tar -xzf release.tar.gz -C releases/$n && rm release.tar.gz && releases/$n/activate.sh'
```

`activate.sh` changes the database, starts the release and checks that all websites answer. If not, the release before comes back. Database changes are not undone. To go back later, run `activate.sh` of an older release; the last three are kept.

After a change in `shared/.env`, run `~/apps/sellora/current/activate.sh`.

## First time

1. DNS: `<domain>` and `*.<domain>` to the server. Below a domain that is already on Cloudflare, such as `sellora.example.com`, both must be "DNS only": the free certificate doesn't reach that deep.
2. A certificate for both names, with `certbot certonly --dns-cloudflare`.
3. The database user needs the right to create a role: `createuser --createrole --pwprompt sellora`, then `createdb -O sellora sellora`.
4. Node 22 in `~/.local/node` and `npm install -g pm2`. `loginctl enable-linger <user>` and a user service that runs `pm2 resurrect` bring everything back after a restart.
5. `deploy/vps/env.example` as `~/apps/sellora/shared/.env`, only readable by the user. Use a Redis database no other app uses.
6. Build and activate as above, then `deploy/vps/nginx.conf` in `/etc/nginx/sites-available`, with your domain.
7. The first admin: `cd ~/apps/sellora/current/api/apps/api && set -a && . ~/apps/sellora/shared/.env && set +a && node dist/admin/create.js you@example.com`

## Looking after it

`pm2 ls` and `pm2 logs sellora-api` show how it is doing. Copy the database (`pg_dump`), `shared/media` and `shared/.env` to another place every day, encrypted.
