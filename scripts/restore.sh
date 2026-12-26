#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
[[ $# == 2 && "$2" == --confirm-fresh ]] || { echo "Usage: $0 /path/to/backup --confirm-fresh (new empty installation only)" >&2; exit 2; }
source_dir=$(realpath -- "$1")
[[ -d "$source_dir" ]]
[[ -z "$(docker compose ps -q --status running app)" ]] || { echo 'Stop the application first.' >&2; exit 1; }
[[ ! -L uploads ]] || exit 1
[[ ! -e uploads || -d uploads ]] || exit 1
[[ ! -d uploads || -z "$(find uploads -mindepth 1 -print -quit)" ]] || { echo 'Uploads must be empty.' >&2; exit 1; }
exec 8>./.restore.lock
flock -n 8 || exit 1
# Verify exact expected filenames only (untrusted manifests must not name other files).
python3 - "$source_dir" <<'PY'
import hashlib, pathlib, sys
p=pathlib.Path(sys.argv[1])
expected={'db.dump','uploads.tar.gz','revision'}
if (p/'master-key').exists(): expected.add('master-key')
checks={}
for line in (p/'SHA256SUMS').read_text().splitlines():
    digest,name=line.split(maxsplit=1)
    if name not in expected or name in checks or len(digest)!=64:
        raise SystemExit('Invalid checksum manifest')
    checks[name]=digest
if set(checks)!=expected: raise SystemExit('Incomplete checksum manifest')
for name,digest in checks.items():
    file=p/name
    if not file.is_file() or file.is_symlink(): raise SystemExit('Invalid backup file')
    with file.open('rb') as f:
        if hashlib.file_digest(f,'sha256').hexdigest()!=digest: raise SystemExit('Checksum mismatch')
if 'master-key' in expected:
    import re
    if not re.fullmatch(r'[a-f0-9]{64}\n?',(p/'master-key').read_text()): raise SystemExit('Invalid backup master key')
PY
if [[ ! -f "$source_dir/master-key" ]]; then
  # Only legacy dumps without the setup table can omit the master key.
  listing=$(docker compose exec -T postgres pg_restore -l < "$source_dir/db.dump")
  if grep -Eq 'TABLE( DATA)? public setup_config( |$)' <<< "$listing"; then
    echo 'This setup database requires its matching master key.' >&2; exit 1
  fi
fi
stage=$(mktemp -d .restore-XXXXXXXX)
trap 'rm -rf -- "$stage"' EXIT
# Reject path traversal, links, special files, and duplicate file entries.
python3 - "$source_dir/uploads.tar.gz" "$stage" <<'PY'
import pathlib, shutil, sys, tarfile
staging=pathlib.Path(sys.argv[2])
seen=set()
with tarfile.open(sys.argv[1],'r:gz') as archive:
    for m in archive:
        p=pathlib.PurePosixPath(m.name)
        if p.is_absolute() or '..' in p.parts or not p.parts or p.parts[0]!='uploads' or not (m.isdir() or m.isfile()) or p in seen:
            raise SystemExit('Unsafe or duplicate upload archive path')
        seen.add(p)
        dest=staging.joinpath(*p.parts)
        if m.isdir(): dest.mkdir(parents=True,exist_ok=True)
        else:
            dest.parent.mkdir(parents=True,exist_ok=True)
            with archive.extractfile(m) as src, dest.open('xb') as dst: shutil.copyfileobj(src,dst)
if not (staging/'uploads').is_dir(): raise SystemExit('Missing uploads root')
PY
rows=$(docker compose exec -T postgres sh -ec 'psql -XAtq -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" "$POSTGRES_DB"' <<'SQL'
SELECT count(*) FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_%' AND c.relkind IN ('r','p','S','v','m','f');
SQL
)
[[ "$rows" == 0 ]] || { echo 'Database must be empty; restore into a fresh installation.' >&2; exit 1; }
if [[ -f "$source_dir/master-key" ]]; then
  # Never copy DB/Redis passwords from the backup. Replace only the key on the fresh,
  # stopped installation, atomically, through the unprivileged container.
  docker compose run --rm --no-deps -T app node -e 'const fs=require("node:fs"),crypto=require("node:crypto");const root="/app/state",key=fs.readFileSync(0,"utf8").trim();if(!/^[a-f0-9]{64}$/.test(key))process.exit(1);if(fs.existsSync(root+"/setup-completed"))process.exit(1);const temp=root+"/master-key."+crypto.randomBytes(12).toString("hex")+".tmp";const fd=fs.openSync(temp,"wx",0o600);try{fs.writeFileSync(fd,key+"\n");fs.fsyncSync(fd)}finally{fs.closeSync(fd)}fs.renameSync(temp,root+"/master-key");const dir=fs.openSync(root,"r");try{fs.fsyncSync(dir)}finally{fs.closeSync(dir)}' < "$source_dir/master-key"
fi
docker compose exec -T postgres sh -ec 'pg_restore --single-transaction --exit-on-error --no-owner -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < "$source_dir/db.dump"
if [[ -d uploads ]]; then rmdir uploads; fi
mv -- "$stage/uploads" uploads
echo 'Restore complete. Keep the original application stopped; start the restored stack only when ready.'
