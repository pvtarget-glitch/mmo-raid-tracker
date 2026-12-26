#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
mkdir -p backups
exec 9>backups/.worker
flock -n 9 || exit 0
sql(){
 docker compose exec -T postgres sh -ec 'psql -XAtq -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" "$POSTGRES_DB"' <<< "$1"
}
for kind in backup update; do
 if [[ "$kind" == update && "${ALLOW_UPDATE:-0}" != 1 ]]; then continue; fi
 claimed=$(sql "UPDATE maintenance SET state='running' WHERE kind='$kind' AND state='pending' AND requested_at>now()-interval '1 day' RETURNING kind")
 if [[ "$claimed" != "$kind" ]]; then continue; fi
 mark_failed(){ sql "UPDATE maintenance SET state='failed' WHERE kind='$kind'"; }
 trap mark_failed ERR
 bash scripts/backup.sh
 if [[ "$kind" == update ]]; then
  test "$(git branch --show-current)" = main
  test -z "$(git status --porcelain)"
  case "$(git remote get-url origin)" in
   https://github.com/pvtarget-glitch/mmo-raid-tracker.git|https://github.com/pvtarget-glitch/mmo-raid-tracker|git@github.com:pvtarget-glitch/mmo-raid-tracker.git|git@github.com:pvtarget-glitch/mmo-raid-tracker) ;;
   *) echo 'Unexpected origin' >&2; false ;;
  esac
  GIT_TERMINAL_PROMPT=0 git fetch origin main
  git merge-base --is-ancestor HEAD FETCH_HEAD
  git merge --ff-only FETCH_HEAD
  docker compose up -d --build --force-recreate app-init app
  ready=0
  for i in {1..45}; do
   if docker compose exec -T app node scripts/ready.cjs; then
    ready=1
    break
   fi
   sleep 2
  done
  test "$ready" = 1
 fi
 sql "UPDATE maintenance SET state='done' WHERE kind='$kind'"
 trap - ERR
done
