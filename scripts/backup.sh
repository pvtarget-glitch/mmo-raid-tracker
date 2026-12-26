#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
mkdir -p backups uploads
exec 8>backups/.backup.lock
flock -n 8 || { echo "Backup already running" >&2; exit 1; }
dir=$(mktemp -d backups/.partial-XXXXXXXX)
restart=0
cleanup(){
  local status=$?
  if [[ -d "$dir" ]]; then rm -rf -- "$dir"; fi
  if [[ "$restart" == 1 ]]; then docker compose start app >&2 || status=1; fi
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
case "${1:-}" in
  --quiesce)
    if [[ -n "$(docker compose ps -q --status running app)" ]]; then
      restart=1
      docker compose stop app >&2
    fi ;;
  '') echo 'Live backup: database snapshot and uploads may differ. Use --quiesce for a consistent maintenance backup.' >&2 ;;
  *) echo "Usage: $0 [--quiesce]" >&2; exit 2 ;;
esac
docker compose exec -T postgres sh -ec 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$dir/db.dump"
docker compose exec -T postgres pg_restore -l < "$dir/db.dump" >/dev/null
# A matching master key is required to decrypt setup_config. Stream it only to the private backup file.
docker compose run --rm --no-deps -T app node -e 'const key=require("./dist/setup/state").secretFile("master");process.stdout.write(key+"\n")' > "$dir/master-key"
chmod 600 "$dir/master-key"
docker compose run --rm --no-deps -T app tar -czf - uploads > "$dir/uploads.tar.gz"
tar -tzf "$dir/uploads.tar.gz" >/dev/null
git rev-parse HEAD > "$dir/revision" 2>/dev/null || echo archive-install > "$dir/revision"
(cd "$dir" && sha256sum db.dump uploads.tar.gz revision master-key > SHA256SUMS)
dest="backups/$(date -u +%Y%m%dT%H%M%SZ)-${dir##*-}"
mv -- "$dir" "$dest"
echo "$dest"
