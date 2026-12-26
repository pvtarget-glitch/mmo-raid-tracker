#!/usr/bin/env bash
# Run only when deliberately rotating dashboard sessions. Does not restart containers.
set +x
set -euo pipefail
if (( $# > 1 )); then
  echo "Usage: $0 [path/to/.env]" >&2
  exit 2
fi
root="$(cd "$(dirname "$0")/.." && pwd)"
target="${1:-$root/.env}"
python3 - "$target" <<'PY'
import os, pathlib, re, stat, subprocess, sys, tempfile

path = pathlib.Path(sys.argv[1])
temp = None

def fail(message):
    raise SystemExit(message)

def closed(value, quote):
    # dotenv allows quoted multiline values. Do not edit text inside them.
    escaped = False
    for char in value:
        if escaped:
            escaped = False
        elif char == 92:
            escaped = True
        elif char == quote:
            return True
    return False

try:
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW)
    with os.fdopen(fd, 'rb') as current:
        original = os.fstat(current.fileno())
        if not stat.S_ISREG(original.st_mode) or original.st_uid != os.getuid():
            fail('Use a regular .env file owned by the current operator, not sudo.')
        if original.st_size > 1024 * 1024:
            fail('.env file is too large; no change made.')
        data = current.read(1024 * 1024 + 1)
    if len(data) > 1024 * 1024 or b'\x00' in data:
        fail('Invalid .env file; no change made.')
    bom = b'\xef\xbb\xbf' if data.startswith(b'\xef\xbb\xbf') else b''
    source = data[len(bom):]
    assignment = re.compile(rb'^[ \t]*(?:export[ \t]+)?([A-Za-z_][A-Za-z0-9_]*)[ \t]*=[ \t]*(.*)$')
    # Generate without printing the secret or exposing it as a command argument.
    secret = subprocess.check_output(['openssl', 'rand', '-hex', '32']).strip()
    if not re.fullmatch(rb'[0-9a-f]{64}', secret):
        fail('Secret generator failed; no change made.')
    lines = []
    replaced = False
    multiline = None
    eol = b'\r\n' if b'\r\n' in source else b'\n'
    for raw in source.splitlines(keepends=True):
        line = raw.rstrip(b'\r\n')
        if multiline is not None:
            lines.append(raw)
            if closed(line, multiline):
                multiline = None
            continue
        match = assignment.fullmatch(line)
        if not match:
            lines.append(raw)
            continue
        key, value = match.groups()
        if value[:1] in (b'"', b"'", b'`') and not closed(value[1:], value[0]):
            if key == b'SESSION_SECRET':
                fail('Multiline SESSION_SECRET is unsupported; no change made.')
            multiline = value[0]
        if key != b'SESSION_SECRET':
            lines.append(raw)
        elif not replaced:
            # Remove duplicate assignments; preserve every unrelated line.
            lines.append(b'SESSION_SECRET=' + secret + (raw[len(line):] or eol))
            replaced = True
    if multiline is not None:
        fail('Unclosed quoted value in .env; no change made.')
    if not replaced:
        if lines and not lines[-1].endswith((b'\n', b'\r')):
            lines.append(eol)
        lines.append(b'SESSION_SECRET=' + secret + eol)
    output = bom + b''.join(lines)
    fd, temp = tempfile.mkstemp(prefix='.session-secret-', dir=path.parent)
    with os.fdopen(fd, 'wb') as replacement:
        os.fchmod(replacement.fileno(), 0o600)
        replacement.write(output)
        replacement.flush()
        os.fsync(replacement.fileno())
    latest = path.lstat()
    if (latest.st_dev, latest.st_ino, latest.st_size, latest.st_mtime_ns) != (
        original.st_dev, original.st_ino, original.st_size, original.st_mtime_ns
    ):
        fail('.env changed concurrently; no change made.')
    os.replace(temp, path)
    temp = None
except (OSError, subprocess.SubprocessError):
    fail('Could not securely update .env; verify ownership, file and openssl.')
finally:
    if temp is not None:
        try:
            os.unlink(temp)
        except OSError:
            pass
print('SESSION_SECRET updated (permissions 0600). Recreate the application to apply; dashboard users must sign in again.')
PY
