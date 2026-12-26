# Master key, application credentials and sessions (5.1.1)

Version 5.1.0 no longer reads SESSION_SECRET, JWT_SECRET or Discord tokens
from .env. The one-shot app-init creates the private master-key file using
32 random bytes (hex, 0600). HKDF-SHA256 with distinct purpose labels derives
separate AES-256-GCM, normal session HMAC and setup session HMAC keys. Encrypted
credentials in setup_config use a fresh 96-bit nonce and an authenticated tag.
The one-time code is independent and is removed after DB completion.

The old rotation script applied to version 5.0.2 only and is removed. **Never
replace master-key with a newly generated value in a completed installation.**
Doing so would also make the existing encrypted Discord/Telegram configuration
unreadable; startup fails closed. Normal sessions are opaque cookies keyed in
Redis by a derived HMAC, expire after eight hours, and can be individually revoked
by logout. Pre-5.1.1 sessions are invalid. Dashboard sessions are HMAC-bound to the effective public origin; login again after changing the operator override.

If the master key is missing or corrupted, stop the app and restore its matching
private backup using the documented fresh recovery procedure. Do not regenerate
credentials in an attempt to open the existing encrypted setup record. If the
master key or backup is disclosed, treat Discord/Telegram credentials as
compromised: revoke them in the provider and plan a fresh isolated setup with
a new configuration and tested data migration. Automatic in-place master-key
rotation or reopening the setup wizard is intentionally not exposed.

Use encrypted off-host backups and protect the state directory from other
local users. A matching backup contains the database and the master key and
must be handled as confidential. Do not paste key material into logs, tickets,
shell command arguments, or chat.
