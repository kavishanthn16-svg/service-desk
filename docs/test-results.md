# Stage 02 validation results

Validated on 2026-12-24 with Node.js 22, npm 11 and the repository working tree:

- `npm.cmd run lint` — passed.
- `npm.cmd run typecheck` — passed for API and web.
- `npm.cmd test -- --runInBand` — passed: API 3 tests and web 3 tests.
- `npm.cmd run build` — passed for API and web.
- `npm.cmd run format:check` — passed.
- `docker compose config` — passed.
- `npm.cmd run db:generate` — passed with Prisma 6.19.0.
- `npm.cmd run db:validate` — passed with the configured schema URL.

Runtime database checks were not completed: Docker CLI/Compose is installed but no Docker engine is available on this machine, and the local PostgreSQL service rejected the project `servicedesk` credentials. Consequently `db:migrate`, `db:seed`, `db:test:setup` and `npm run test:integration` remain explicitly unverified here. The implementation must not be treated as merge-verified until those commands run successfully against PostgreSQL.

Dependency audit results were also recorded without applying breaking upgrades. Production dependencies report four high findings, all in Prisma’s transitive CLI/config dependency chain; including development dependencies reports 28 findings (20 moderate, 6 high, 2 critical), including Vitest, jsdom and Nest CLI transitive packages. `npm audit fix --force` proposes major-version upgrades, so it was not applied as part of this stage.
