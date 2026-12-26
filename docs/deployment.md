# Self-hosting MMO Raid Tracker on a Linux VPS

Existing installations from the former repository must follow [migration.md](migration.md), preserving the existing Compose project and database volume. The stable internal project/database identifiers intentionally retain their old values.

Install Docker Engine and Compose v2 from the distribution/official Docker
repository, Git, OpenSSL, Python 3.11+ and util-linux (flock). Use a dedicated
user; access to the Docker socket is equivalent to root. Allow ports 80/443
and your SSH port only; PostgreSQL and Redis stay private. Obtain credentials
from the Discord Developer Portal and configure bot permissions as documented
in the README. Use a separate test bot for acceptance.

Copy .env.example to .env (chmod 600); generate three distinct random values
with openssl rand -hex 32 for SESSION_SECRET, DB_PASSWORD and REDIS_PASSWORD.
Do not place real credentials in the repository. Example public domain:

```dotenv
API_PORT=3000
CORS_ORIGIN=https://raid.example.org
FRONTEND_URL=https://raid.example.org/
DISCORD_REDIRECT_URI=https://raid.example.org/api/auth/callback
```

Register the exact callback URI in Discord. The backend accepts one exact
origin, HTTPS except loopback local testing. The session cookie is Secure on
HTTPS, HttpOnly, SameSite=Lax, scoped to /api and expires after 8 hours;
sign-out revokes it in Redis. Upgrades require a new login. Existing
JWT_SECRET is accepted only when SESSION_SECRET is missing or empty, not as a JWT verification key. The selected secret must be at least 32 characters; a non-empty but too-short SESSION_SECRET fails startup instead of falling back. See [session-secret.md](session-secret.md) for private atomic rotation and its effect on Redis sessions.
Do not expose a second origin or forward CORS requests from arbitrary origins.

Caddy example (DNS must point to the VPS; automatic TLS):

```caddyfile
raid.example.org {
  request_body {
    max_size 3MB
  }
  reverse_proxy 127.0.0.1:3000
}
```

Nginx example (obtain a certificate with Certbot before enabling TLS; redirect
HTTP to HTTPS; keep host and scheme consistent with .env):

```nginx
server {
  listen 80;
  server_name raid.example.org;
  return 301 https://$host$request_uri;
}
server {
  listen 443 ssl;
  server_name raid.example.org;
  ssl_certificate /etc/letsencrypt/live/raid.example.org/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/raid.example.org/privkey.pem;
  client_max_body_size 3m;
  location / {
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto https;
    proxy_pass http://127.0.0.1:3000;
  }
}
```

Configure proxy-side real-IP rate limiting for internet-facing deployment.
The application deliberately does not trust incoming X-Forwarded-For headers
for rate-limit identity. A large shared reverse proxy can otherwise share
the same application limit. All paths (including /api, /images,
and /uploads/bosses) are proxied; the SPA uses hash routes. The upload paths
need to be publicly reachable by Discord; uploads must not contain secrets.
Image uploads are capped at 2 MiB and re-encoded. See ASSETS.md.

```bash
docker compose config --quiet
docker compose up -d --build --wait --wait-timeout 180
curl -fsS http://127.0.0.1:3000/api/ready
docker compose logs --tail=80 app
```

The app runs as uid/gid 1000 with all Linux capabilities dropped. The one-shot
app-init container runs as root solely to prepare existing logs/uploads
ownership; it exits before the app starts. PostgreSQL/Redis service logs
are mounted read-only in the app. Uploads are not pruned by default. PRUNE_UNUSED_UPLOADS=1 opts in to deleting unreferenced uploads older than seven days after operators have reviewed backups. Existing upload bytes and the pgdata volume
are preserved. Do not mount arbitrary directories into these volumes.
Stop the app before a manual ownership repair. Do not use docker compose
down -v on an existing installation. Run one application replica.

## Backup and recovery

Back up before every upgrade, and regularly to a separate private location:

```bash
bash scripts/backup.sh --quiesce
```

This stops the app if running, dumps PostgreSQL and archives uploads into a
private partial directory, checks the dump and creates SHA256SUMS, atomically
renames the directory and restarts the previous app. A default live backup
does not stop service but can contain DB/upload timing differences. Save
.env separately in an encrypted location. Do not copy Redis session
credentials into backups; users sign in again after restoration. Rotate
secrets after a suspected disclosure. Application and service logs are not
included because they may contain private data.

Restore only into a fresh, isolated installation with an empty database
and empty uploads; the script refuses a running app or nonempty target.
Do not use the same Discord token on two running instances.

```bash
docker compose up -d --wait postgres
bash scripts/restore.sh /absolute/path/to/backup --confirm-fresh
docker compose up -d --build --wait --wait-timeout 180
docker compose ps
```

The restore script verifies the checksum manifest, rejects archive traversal,
symlinks and special files, stages uploads, restores the database in a single
transaction and installs the uploads directory. If anything fails after DB
commit, keep the app stopped and inspect this *disposable* target; do not
retry against the nonempty DB or delete production volumes. Test recovery
on a separate server before relying on backups. Monitor disk usage, log
rotation, Redis health and Discord connectivity. No automated test can
replace a live Discord and HTTPS VPS acceptance check.

For Vue hot-reload development only, use the separate dev origin and register
http://localhost:5173/api/auth/callback; set CORS_ORIGIN=http://localhost:5173
and FRONTEND_URL=http://localhost:5173/. Start the backend on port 3000 and
frontend Vite on port 5173. Do not copy these loopback settings to a VPS.
