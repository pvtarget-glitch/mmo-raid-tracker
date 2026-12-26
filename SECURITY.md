# Security policy

Report suspected vulnerabilities privately to the repository owner via
GitHub private vulnerability reporting when enabled, or contact the owner
through the repository profile. Do not include production tokens, database
dumps, cookies, or confidential server data in public issues. Include the
affected version, reproduction with synthetic data, impact, and suggested fix.

Version 5.0.2 is the maintained development baseline. The project is
self-hosted, single-instance; use HTTPS, private database/Redis networks,
restricted Discord permissions, separate test credentials, and tested
backups. Keep dependencies and container images updated. Session cookies
require the exact configured public origin; the application rejects
cross-origin mutations. Operator-defined uploads are publicly retrievable by
their random links. Report unauthorized access promptly, revoke relevant
credentials and rotate the session secret if necessary.
