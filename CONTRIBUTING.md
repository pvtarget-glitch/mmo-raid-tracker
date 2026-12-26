# Contributing

Create a focused branch, describe the issue and the reason for the change,
and include regression tests. Use Node.js 22, install both lockfiles with
npm ci, build the frontend and run npm test against disposable PostgreSQL
and Redis; follow README.md. For translations add matching Russian keys
and run npm run check:release. Use synthetic data for screenshots and tests.
No game artwork, credentials, database snapshots, or user uploads may be
committed. Do not rewrite migrations that have shipped; add a new migration.
See LICENSE, ASSETS.md and SECURITY.md.
