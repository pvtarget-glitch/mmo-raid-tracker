#!/usr/bin/env bash
# Disposable CI only, not a production installation.
set -euo pipefail
[[ "${CI:-}" == true ]] || { echo 'Run only on disposable CI'; exit 2; }
source_root=$(pwd)
dir=$(mktemp -d)
first="raid-check-${GITHUB_RUN_ID:-$$}-a"
second="raid-check-${GITHUB_RUN_ID:-$$}-b"
cleanup(){
  (cd "$dir/a" && docker compose -p "$first" down -v) >/dev/null 2>&1 || true
  (cd "$dir/b" && docker compose -p "$second" down -v) >/dev/null 2>&1 || true
  sudo rm -rf -- "$dir"
}
trap cleanup EXIT
export DB_PASSWORD=$(openssl rand -hex 32) REDIS_PASSWORD=$(openssl rand -hex 32)
docker tag raid-tracker:check scp-raid-tracker:local
for d in a b; do
 mkdir -p "$dir/$d/scripts" "$dir/$d/uploads" "$dir/$d/logs"
 cp docker-compose*.yml "$dir/$d/"
 cp .env.example "$dir/$d/.env"
 cp scripts/{backup,restore}.sh "$dir/$d/scripts/"
done
cd "$dir/a"
export COMPOSE_PROJECT_NAME=$first
# Existing pre-upgrade data created with root ownership.
sudo mkdir -p uploads/bosses/123456789012345678
printf 'existing fixture\n' | sudo tee uploads/bosses/123456789012345678/demo.txt >/dev/null
sudo chown -R root:root uploads
docker compose up -d --wait postgres redis
docker compose run --rm --no-deps app-init
docker compose run --rm --no-deps app node -e "const fs=require('fs');if(process.getuid()!==1000)throw Error('UID');fs.accessSync('uploads/bosses/123456789012345678/demo.txt',fs.constants.W_OK);fs.writeFileSync('uploads/check.txt','demo');fs.writeFileSync('logs/check.log','demo')"
cmp uploads/bosses/123456789012345678/demo.txt <(printf 'existing fixture\n')
docker compose exec -T postgres sh -ec 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" "$POSTGRES_DB"' <<'SQL'
CREATE TABLE recovery_test (value text);
INSERT INTO recovery_test VALUES ('preserved');
SQL
copy=$(bash scripts/backup.sh --quiesce)
copy=$(realpath "$copy")
cd "$dir/b"
export COMPOSE_PROJECT_NAME=$second
docker compose up -d --wait postgres redis
bash scripts/restore.sh "$copy" --confirm-fresh
docker compose run --rm --no-deps app-init
docker compose run --rm --no-deps app node -e "const fs=require('fs');if(fs.readFileSync('uploads/check.txt','utf8')!=='demo')throw Error('Upload lost')"
[[ "$(docker compose exec -T postgres sh -ec 'psql -XAtq -U "$POSTGRES_USER" "$POSTGRES_DB" -c "select value from recovery_test"')" == preserved ]]
if bash scripts/restore.sh "$copy" --confirm-fresh; then echo 'Restore unexpectedly accepted nonempty target'; exit 1; fi
echo 'Container UID, existing upload bytes, fresh database recovery and refusal checks passed'
