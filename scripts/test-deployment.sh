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
docker tag raid-tracker:check scp-raid-tracker:local
for d in a b; do
 mkdir -p "$dir/$d/scripts" "$dir/$d/uploads" "$dir/$d/logs"
 cp docker-compose*.yml "$dir/$d/"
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
# Start the real app without a .env or Discord credentials.
docker compose up -d --wait --wait-timeout 180 app
docker compose exec -T app node scripts/ready.cjs
docker compose exec -T app node -e 'fetch("http://127.0.0.1:3000/api/setup/status").then(r=>r.json()).then(s=>{if(s.isCompleted||s.publicOrigin!==null||s.callbackUrl!==null)throw Error("Setup must be incomplete with no forced origin")})'
test "$(sudo stat -c '%a:%u' state)" = 700:1000
for f in state/master-key state/setup-code state/db/db-password state/redis/redis-password; do
  test "$(sudo stat -c '%a:%u' "$f")" = 600:1000
done
# All infrastructure secrets must survive re-running app-init.
sudo sha256sum state/master-key state/setup-code state/db/db-password state/redis/redis-password > "$dir/state-before.sha"
docker compose run --rm --no-deps app-init
sudo sha256sum -c "$dir/state-before.sha" >/dev/null
rm "$dir/state-before.sha"
# Insert only a synthetic encrypted setup row (no real gateway token).
docker compose stop app
envelope=$(docker compose run --rm --no-deps -T app node -e 'const {sealSecrets}=require("./dist/setup/crypto");const r=require("node:crypto").randomBytes;process.stdout.write(sealSecrets({discordToken:r(32).toString("hex"),clientSecret:r(32).toString("hex")}))')
docker compose exec -T postgres sh -ec 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" "$POSTGRES_DB" -v envelope="$1"' -- "$envelope" <<'SQL'
UPDATE setup_config SET is_completed=true,encrypted_secrets=:'envelope',client_id='100000000000000042',public_origin='https://raid.example.org',completed_at=now() WHERE id=1;
SQL
unset envelope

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
# Verify decryption under the restored original master key without launching a live Discord session.
restored=$(docker compose exec -T postgres sh -ec 'psql -XAtq -U "$POSTGRES_USER" "$POSTGRES_DB" -c "SELECT encrypted_secrets FROM setup_config WHERE id=1"')
printf '%s' "$restored" | docker compose run --rm --no-deps -T app node -e 'const fs=require("fs");const result=require("./dist/setup/crypto").unsealSecrets(fs.readFileSync(0,"utf8"));if(!result.discordToken||!result.clientSecret)throw Error("Restore decryption")'
unset restored
[[ "$(docker compose exec -T postgres sh -ec 'psql -XAtq -U "$POSTGRES_USER" "$POSTGRES_DB" -c "SELECT public_origin FROM setup_config WHERE id=1"')" == https://raid.example.org ]]
[[ "$(docker compose exec -T postgres sh -ec 'psql -XAtq -U "$POSTGRES_USER" "$POSTGRES_DB" -c "select value from recovery_test"')" == preserved ]]
if bash scripts/restore.sh "$copy" --confirm-fresh; then echo 'Restore unexpectedly accepted nonempty target'; exit 1; fi
echo 'No-env Compose first boot, private stable state, non-root upgrades, encrypted setup and public origin recovery, uploads and refusal checks passed'
