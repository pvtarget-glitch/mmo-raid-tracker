# Dashboard session secret: legacy fallback and rotation

The server reads `SESSION_SECRET || JWT_SECRET` on startup, then requires at
least 32 characters. Thus:

- A non-empty SESSION_SECRET takes precedence. If it is shorter than 32
  characters, startup fails even if the old JWT_SECRET would have been valid.
- An absent or empty SESSION_SECRET uses a non-empty legacy JWT_SECRET of
  at least 32 characters. Existing installations with a sufficiently strong
  legacy secret do not need an immediate change merely to start 5.0.2.
- A legacy JWT is never accepted as a login credential. JWT_SECRET is now
  only a compatibility fallback for the new session HMAC.
- For a fresh install use a separately generated SESSION_SECRET. Do not reuse
  DB_PASSWORD, REDIS_PASSWORD or a Discord token.

## Deliberate rotation on an existing Linux installation

Run as the owner of the installation (not sudo); use the actual repository
root and keep the normal Compose project name/options. Back up .env in your
usual private encrypted backup location. Rotation logs everyone out of the web
dashboard; plan a suitable time.

```bash
cd /opt/mmo-raid-tracker
bash scripts/rotate-session-secret.sh
docker compose up -d --force-recreate --no-deps --wait --wait-timeout 180 app
curl -fsS http://127.0.0.1:3000/api/ready
```

The script generates 64 hex characters with `openssl rand -hex 32`, writes a
single SESSION_SECRET line to the existing .env using atomic replacement, sets
mode 0600, preserves other variables and does not print the value. It refuses
symlinked or non-operator-owned files, oversized files and unclosed quoted
values. An optional explicit file
path lets operators use a different .env. If Compose is configured with an
explicit session-secret override outside .env, update that authorized secret
source instead: environment overrides can defeat a file-only rotation.
Do not use a plain container restart, which would retain the old environment.

Keep the old JWT_SECRET in .env if needed for compatibility with the archived
version, but the new non-empty SESSION_SECRET wins. Never roll back to an old
secret if it might have been compromised.

Current sessions use a random opaque, HttpOnly cookie. Redis holds
`auth:session:<HMAC-SHA256(secret, token)>` with an eight-hour TTL. A different
secret produces a different key; the old cookies no longer find their records
and /api/auth/me returns 401. Users sign in again and get new sessions. Old
records may remain until their own remaining TTL expires; reverting to the old
secret before expiry could make them usable again. Do **not** run FLUSHDB,
FLUSHALL or delete Redis/PG volumes: no cache-wide clearing is required for
rotation, and it would affect unrelated application state. Dashboard sessions,
not PostgreSQL raid records or uploaded images, are affected. Bot commands
continue to use Discord permissions; the app restart briefly interrupts
service.

The readiness endpoint also checks Discord/PostgreSQL/Redis. If it takes time
to reconnect, inspect service logs without printing credentials.
