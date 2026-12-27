# Stage 14 security and concurrency audit

The audit uses the isolated PostgreSQL test database and the real NestJS HTTP application. Each run resets `service_desk_test` before seeding, and temporary request fixtures are removed by the test suite.

| ID     | Preconditions                                                   | Action                                                       | Expected result                                                          | Actual result                                                                                        | Status |
| ------ | --------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- | ------ |
| SEC-01 | Active intake session and CSRF cookie                           | Omit CSRF, then send an untrusted origin on logout           | Cookie-authenticated mutations are rejected                              | Both attempts returned 403; session cookie was HttpOnly                                              | PASS   |
| SEC-02 | Seeded intake, coordinator and active technician accounts       | Exercise customer and technician directory endpoints by role | Only permitted roles receive data; safe projections omit password hashes | Technician customer access rejected; coordinator access allowed; no technician password hash exposed | PASS   |
| SEC-03 | Active and inactive seeded accounts                             | Logout, reuse the session, and attempt inactive login        | Revoked sessions and inactive accounts are rejected generically          | `/auth/me` returned 401 after logout; inactive login returned generic 401                            | PASS   |
| CON-01 | Triaged request, two coordinator sessions, same request version | Submit two simultaneous assignments                          | Exactly one lifecycle mutation commits                                   | Responses were HTTP 200 and 409; final version incremented once; one ASSIGNED event                  | PASS   |

Existing assignment E2E also covers concurrent assignment, while the database integration suite covers concurrent reference generation, transaction rollback, ownership constraints and idempotency.

## Dependency audit

`npm audit --omit=dev` reports 4 high-severity transitive Prisma CLI/config findings. `npm audit --include=dev` reports 28 findings: 20 moderate, 6 high and 2 critical, primarily in Vitest, Jest/Nest CLI, jsdom and transitive tooling. Force upgrades were not applied because npm reports breaking-version changes for available fixes. These remain dependency-maintenance limitations.

No secrets, `.env` files, assessment PDFs or audit bypasses were added. The final browser review also verified CSRF rejection, failed-mutation rollback, concurrent idempotent submission and role-separated lifecycle transitions using disposable test fixtures.

The browser smoke suite starts the Vite frontend automatically when no local server is already running.
