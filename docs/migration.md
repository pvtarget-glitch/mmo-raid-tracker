# Migration from v5.0.2 / SCP Raid Tracker to MMO Raid Tracker 5.1.1

Do **not** pull a new independent Git history into the former checkout,
force-reset, or remove old Git history. Do not enable automatic update
across this version boundary. The stable database/project identifiers
`scp_raid_tracker`, `scp-raid-tracker` and pgdata remain for compatibility;
existing boss records, raid data, attendance, DKP and uploads are retained.
The old .env credential format is no longer used. Configure Discord and
optionally Telegram in the new wizard.

## Recommended: validated transfer into a new isolated installation

1. Stop the old maintenance update worker. In the **old version's** checkout
   create a private backup using its own `bash scripts/backup.sh --quiesce`.
   Confirm the dump and uploads manifest. Retain the old .env privately for
   reference only. Keep the existing named pgdata volume; never use down -v.
2. Clone the new project into a distinct directory. If on the same host, use
   a different Compose project name, e.g. `export COMPOSE_PROJECT_NAME=raid-new`
   for **every** command in the new directory. Configure the same public HTTPS
   domain in the reverse proxy; set a different optional API_PORT only if needed.
   Confirm the public address in the wizard. Do not copy the old .env containing credentials.
3. Stop the old bot with `docker compose down` in the old directory once you
   are ready to switch. Start only the new PostgreSQL and Redis:

   ```bash
   docker compose up -d --build --wait postgres redis
   bash scripts/restore.sh /absolute/path/to/old/backup --confirm-fresh
   docker compose up -d --build
   ```

   The restore accepts the prior version's checksum manifest if the dump has
   no setup_config table. Migrations add the incomplete setup record and retain
   older data. The new state is independent; keep the original private backup.
4. Obtain the host code in the new directory using
   `docker compose exec -T app cat /app/state/setup-code`. Complete setup at
   the intended public origin with your own Discord application (and optional
   Telegram configuration). Ensure the original bot is not running. Verify
   /api/ready, guilds, boss overrides, scheduled events, uploaded images,
   attendance, DKP, and a /tod in a test guild. Make a new private backup.

The original database and uploads are untouched by this transfer. If it fails,
stop the new stack without deleting volumes. The original installation can
be restarted once the new bot is stopped; do not run both concurrently.

## In-place upgrade (advanced; standard database identity only)

Use the transfer above if the old DB name/user is not exactly
`scp_raid_tracker` / `raid`, or if the old credential is unknown.
The new init container cannot automatically change the password of an existing
PostgreSQL cluster. It deliberately does not read old .env secrets. Starting
with an unrelated file-generated password will fail database authentication;
it does not wipe the cluster. After a validated backup, an operator may
preserve the existing default PostgreSQL credential in the new
`state/db/db-password` file before app-init runs, mode 0600, ownership
1000:1000, directory modes 0700. Use a private terminal and never put the
credential in a command-line argument, Git or logs. Existing credentials
must use the supported characters (letters, digits, common punctuation
`_!@#$%^&*+=.,:;?-`) and be 16–128 characters; otherwise use the validated
transfer. For this advanced method, first stop the old app and keep the
same exact Compose project name and existing pgdata volume, prepare the
private credential file through a trusted filesystem editor, then start the
new stack. New Redis credentials and a new session key invalidate old web
sessions. New setup does not overwrite existing raid data. Do not
automatically delete state or reuse an unrelated master key.

## Upgrade an already configured 5.1.0 installation to 5.1.1

This is an in-place schema upgrade, not a fresh setup. Back up using the current
version, preserve state/ and the pgdata volume, and keep the previous
PUBLIC_ORIGIN and API_PORT values unchanged for the first 5.1.1 startup.
The migration records the previously effective address (PUBLIC_ORIGIN if
provided, otherwise localhost + API_PORT) in the completed setup_config row.
An incomplete setup remains incomplete and must confirm its address in the wizard.
Encrypted application credentials are not re-encrypted or changed, and the
gateway starts normally. No one-time setup code is regenerated. Web sessions
must be re-established because session keys now include the effective origin.

```bash
bash scripts/backup.sh --quiesce
git pull --ff-only
docker compose up -d --build --wait --wait-timeout 180
```

Check /api/setup/status and the exact callback URI. When the stored public address
has been confirmed, a matching PUBLIC_ORIGIN override is no longer necessary.
Remove it only if desired, recreate app, and verify status again. For a relocation,
follow the [explicit override procedure](deployment.md#public-address-recovery-or-relocation).
Never delete state/ or pgdata. For disaster recovery use the matching backup
including master key and retain the prior origin for older 5.1.0 backups.
