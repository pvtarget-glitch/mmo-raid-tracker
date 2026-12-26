# Publication checklist

MMO Raid Tracker starts with a new Git history from the reviewed, MIT-licensed
5.0.2 source. The former private project remains a separate archive and must
not be made public. Its historical game artwork, old commits, branches, tags,
release assets and other private metadata are not part of this repository.

Before changing repository visibility or creating a release:

1. Verify the exact main commit, all reachable refs, source archive, and
   commit identities. Automated CI scans both current exported source and
   reachable Git history for secrets and runs build/integration/deployment
   checks. Inspect attribution and dependency licenses.
2. Check that no user uploads, credentials, database dumps, private logs
   or unauthorized artwork appear in code, history, CI artifacts or issues.
3. Review the MIT license for the owner's code and separate third-party
   notices in ASSETS.md. Use only artwork you have permission to publish.
4. Only after the owner has reviewed the results and authorized publication,
   change visibility and create a release. A green CI is not a live Discord
   or VPS certification.

For existing installations see docs/migration.md. Preserve the stable Compose
project name and data volumes instead of treating a source repository rename
as a database migration.
