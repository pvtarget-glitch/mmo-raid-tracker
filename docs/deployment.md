# Self-hosting MMO Raid Tracker on a Linux VPS (5.1.1)

Install Docker Engine and Compose v2 from the distribution/official Docker repository,
Git, Python 3.11+ and util-linux (flock). Use a dedicated Linux user; Docker socket
access is equivalent to root. Allow ports 80/443 and SSH only. PostgreSQL and Redis
are internal. Use a separate test Discord application for acceptance.

## Fresh installation: two commands after cloning

```bash
git clone https://github.com/pvtarget-glitch/mmo-raid-tracker.git
cd mmo-raid-tracker
docker compose up -d --build
docker compose exec -T app cat /app/state/setup-code
```

For a local installation open http://localhost:3000. Copy the one-time setup code
directly from your private terminal into the wizard. Never share it, paste it into
a support issue, or log it. The code only exists before completion. If app-init or
the app is still starting, wait for `docker compose ps` to show app running.

For a **public HTTPS VPS**, first obtain a domain pointed at the server, configure
the reverse proxy below, and open the final HTTPS address in the browser.
**No .env is required** for a standard installation. After host-code verification,
the wizard suggests the browser's current origin. Confirm that address. If you enter
a different origin, the wizard offers a link to open it and you must enter the code
again there. No setup session, token or credentials are transferred to the new origin.
The app never fetches the proposed URL to validate it.

Only HTTPS is supported outside localhost, 127.0.0.1 or ::1. Plain HTTP LAN addressing
is intentionally disabled for setup and sign-in; use a trusted HTTPS reverse proxy
or an SSH port-forward to localhost for local administration. The origin must have
no credentials, path (other than /), query or fragment. The wizard computes the
exact OAuth2 callback, e.g. https://raid.example.org/api/auth/callback. Register
it in Discord Developer Portal > OAuth2 > Redirects. Use Bot to enable Server
Members and Message Content privileged intents. Copy the bot token, application
ID and client secret into the wizard. For global owner access use actual Discord
user IDs from Developer Mode, not server roles. Optional Telegram verification
only sends a test message when the operator explicitly presses that button.

The invite link requests the channel, message, role-overwrite, event and reminder
permissions needed by the app, not Administrator. Review it before inviting.
After setup the gateway starts in the same process, and the initial setup
endpoints are closed. The status route returns only completion, effective public address, callback URL and override indicator.

## Reverse proxy

Caddy with automatic TLS:

```caddyfile
raid.example.org {
  request_body {
    max_size 3MB
  }
  reverse_proxy 127.0.0.1:3000
}
```

Nginx (obtain a certificate with Certbot before enabling TLS):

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
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-Proto https;
    proxy_pass http://127.0.0.1:3000;
  }
}
```

Preserve the incoming public Host header (including a non-default port). The application never derives the trusted address from Host, X-Forwarded-Host, Forwarded or Referer; it checks Host against the confirmed origin as a guard for protected routes. If the proxy rewrites Host to its upstream address, setup confirmation is refused before persistence.

Configure proxy-side real-IP rate limits, especially before completing setup.
The app rate-limits host-code attempts and setup mutations without trusting
client-supplied X-Forwarded-For. All paths including /api, /images and
/uploads/bosses must be proxied. SPA routing uses hashes. Discord must be able to
fetch public image URLs; uploads are re-encoded and capped at 2 MiB.
Do not place confidential content in public uploads.

## State and health

```bash
docker compose ps
curl -fsS http://127.0.0.1:3000/api/ready
docker compose logs --tail=80 app
```

HTTP 200 `setup-required` means PostgreSQL/Redis and setup are available;
`ready` means the Discord client is also ready. A completed setup with a
disconnected gateway returns HTTP 503; the app stays up, retries failed
initial gateway login, and Discord.js reconnects established sessions.
Do not mistake this for an end-to-end live Discord certification.

The non-root app uses uid/gid 1000, all capabilities dropped. The one-shot
app-init creates private `state/` (0700), independent 0600 service credential
files, 32-byte random master key and one-time host code. PostgreSQL and Redis
are each mounted only the relevant service credential subdirectory. Redis
uses a temporary protected config file; passwords are not Docker command-line
arguments or Compose environment variables. App state must not be served by
the proxy or committed to Git. The database holds AES-256-GCM encrypted
application credentials; the key is derived from the master key using HKDF.
An independently derived HMAC key protects dashboard sessions, which expire
after eight hours and are bound to the effective origin. Setup authorization is a separate 15-minute HttpOnly cookie bound to the browser's exact origin and confirmed through a same-origin JSON request. Cross-site requests without browser same-origin Fetch Metadata are rejected. Secure cookies are used for HTTPS.
Do not delete or regenerate the master key. See [key and recovery policy](session-secret.md).

Existing database and uploaded data are preserved. For migrations from 5.0.2
or the old repo, follow [migration.md](migration.md) before starting; the old
.env format is not supported. Never run `docker compose down -v` on an
existing installation. Run one app replica only.

## Backup and recovery

```bash
bash scripts/backup.sh --quiesce
```

This stops the app if running, dumps PostgreSQL, archives uploads, streams the
matching master key into the private backup directory, verifies the dump,
writes checksums, and atomically renames the directory before restarting the app.
A live backup without --quiesce may capture inconsistent DB/upload timing.
The backup **contains the means to decrypt stored credentials**: keep it in
encrypted private storage with restricted access. Do not copy Redis sessions
or DB/Redis passwords; fresh recovery generates new service credentials.
The confirmed public origin is included in the DB dump. If using an explicit recovery override or non-default port, save that optional configuration separately.

Restore only into a fresh isolated deployment with empty PostgreSQL and empty
uploads. Do not start the restored app while its original bot is running.
Use a different directory and Compose project name when restoring on the same host.

```bash
docker compose up -d --build --wait postgres redis
bash scripts/restore.sh /absolute/path/to/backup --confirm-fresh
docker compose up -d --build --wait --wait-timeout 180
```

The restore script verifies the exact checksum manifest, rejects archive traversal,
symlinks and special files, atomically installs the matching master key, restores
the database in a single transaction and stages uploads. A legacy backup without
setup_config may omit the master key; it opens the wizard on first app launch.
Completed setup, including the recorded public address, is restored without reusing the one-time code. If restoring a 5.1.0 dump, preserve the old effective PUBLIC_ORIGIN/API_PORT for the first 5.1.1 migration. If restore fails
after DB commit, keep the target stopped; do not retry into a nonempty target.
Test disaster recovery on a separate server before relying on backups.

## Public address recovery or relocation

After completion, the public origin is fixed in PostgreSQL. There is no public
API allowing a client or proxy header to overwrite it. If the domain changes or
becomes unavailable, use the operator-controlled **optional** .env:

```dotenv
PUBLIC_ORIGIN=https://new-raid.example.org
# API_PORT=3000
```

1. Back up the current installation. Configure DNS, HTTPS and Host-preserving
   reverse proxy for the new address. Register the new exact
   `https://new-raid.example.org/api/auth/callback` redirect in Discord.
2. Set PUBLIC_ORIGIN and recreate only the application container:
   `docker compose up -d --force-recreate app`. Confirm
   `/api/setup/status` reports the override and open the new public address.
   Log in again; sessions are scoped to the effective origin.
3. The override takes priority over the stored DB address but does not update it.
   To revert, restore the original reachable DNS/TLS and Discord callback,
   remove PUBLIC_ORIGIN and recreate app again. Existing setup stays completed.
   Never delete state or the database to change a domain.

If you open the dashboard through an alias, the web UI displays the configured
address and a link rather than submitting credentials there. The read-only
setup status and health routes stay accessible even on a mismatched host.
An invalid override is rejected at startup; correct/remove it and recreate app.

## Local development

For non-container development, create a private 0700 state directory with
0600 master-key, setup-code, db/db-password and redis/redis-password containing
disposable credentials; set RAID_STATE_DIR to that directory. Configure the
database/Redis addresses using DB_HOST, DB_PORT, DB_USERNAME, DB_NAME,
REDIS_HOST and REDIS_PORT. Use a password-protected test Redis instance.
Vite proxies /api, /images and /uploads to localhost:3000 while preserving Host; set
PUBLIC_ORIGIN=http://localhost:5173 for hot-reload OAuth2 testing and register
the exact redirect URL. Never expose a development origin on a VPS.
