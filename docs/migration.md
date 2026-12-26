# Migration from the former SCP Raid Tracker repository

The new repository has independent Git history. Do **not** pull it into an
old checkout, force-reset, or remove old Git history. Version 5.0.2 keeps the
same database schema, Redis session namespace, Discord callback routes,
upload paths, database default `scp_raid_tracker`, Compose project name
`scp-raid-tracker`, image tag `scp-raid-tracker:local` and named pgdata volume.
These are compatibility identifiers, not the public brand.

## Existing Docker Compose installation (Linux)

Use an isolated clone alongside the old installation. Before proceeding,
make a tested database/uploads backup and a private copy of your .env.
Never post configuration, backups, logs or uploads to GitHub. Do not start
two bot instances with the same token or database.

1. In the **old** installation determine the running Compose project name
   without printing environment secrets:

   ```bash
   docker compose config --format json | python3 -c 'import json,sys; print(json.load(sys.stdin)["name"])'
   docker compose ps
   bash scripts/backup.sh --quiesce
   ```

   If using a custom Compose project name, keep the same `-p NAME` or
   COMPOSE_PROJECT_NAME for every old and new Compose command. The default
   project name is `scp-raid-tracker`; the default named database volume is
   `scp-raid-tracker_pgdata`. Check the actual volume before proceeding.

2. Clone the new repo into a different directory and copy the existing
   configuration while preserving private permissions. Replace the example
   directories with your actual paths:

   ```bash
   old=/opt/scp-raid-tracker
   new=/opt/mmo-raid-tracker
   git clone https://github.com/pvtarget-glitch/mmo-raid-tracker.git "$new"
   cd "$old"
   docker compose down    # NEVER use -v or --volumes
   cp -p .env "$new/.env"
   chmod 600 "$new/.env"
   mkdir -p "$new/uploads" "$new/logs"
   sudo cp -a uploads/. "$new/uploads/"
   sudo cp -a logs/. "$new/logs/"
   ```

   The old Compose project must be stopped before synchronizing bind mounts.
   If a directory does not exist, leave its new equivalent empty. Preserve
   backups in the old private directory or another private location. Keep
   the same existing PostgreSQL/Redis passwords, public origin, callback
   and bot token. Do not expose a second instance. If SESSION_SECRET is absent or empty, a legacy JWT_SECRET of at least 32 characters is accepted. A deliberately new SESSION_SECRET invalidates existing dashboard sessions after app recreation, not raid data. See [session-secret.md](session-secret.md) for the rotation command; do not dump or flush Redis.

3. In the new checkout verify the selected project is exactly the same
   as before, and the correct pgdata volume already exists:

   ```bash
   cd "$new"
   docker compose config --format json | python3 -c 'import json,sys; print(json.load(sys.stdin)["name"])'
   docker volume inspect scp-raid-tracker_pgdata --format '{{.Name}}'
   docker compose up -d --build --wait --wait-timeout 180
   docker compose ps
   curl -fsS http://127.0.0.1:3000/api/ready
   ```

   Substitute your actual project name/port/volume when different. The
   app-init container adjusts permissions without changing upload contents.
   Sign in and verify guilds, boss overrides, scheduled events, uploaded
   images, attendance and DKP. Check /tod in a test guild. Verify a fresh
   backup before enabling automatic maintenance.

4. If migration fails, stop the new stack **without deleting volumes**.
   Do not start both stacks. Retain the old checkout and its private
   backup. Reconcile any changes made to copied uploads/logs before
   restarting the old installation; if data was changed, restore a tested
   pre-upgrade backup into a fresh isolated database rather than overwriting
   a running production installation.

For a separate fresh installation, follow README.md and docs/deployment.md.
Future git pull --ff-only and the maintenance update worker must target this
new repository only.
