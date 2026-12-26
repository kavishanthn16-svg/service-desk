# Stage 03 requirements traceability

| Requirement                      | Implementation                                                                     | Verification                                                               |
| -------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| PostgreSQL-backed persistence    | `compose.yaml`, Prisma schema and explicit migration                               | Compose config parse; `db:validate`; runtime pending until reachable DB    |
| Six core entities                | `User`, `Customer`, `Contact`, `ServiceLocation`, `ServiceRequest`, `RequestEvent` | [erd.md](erd.md); Prisma schema validation                                 |
| Stable references                | Database sequences and unique `CU-`/`SR-` reference columns                        | Migration SQL; integration test fixture assertions when DB is available    |
| Customer/location ownership      | Composite foreign keys from locations and requests                                 | Migration SQL; integration test rejects mismatched ownership               |
| Request lifecycle integrity      | PostgreSQL lifecycle CHECK constraints plus status fields                          | Migration SQL; integration test rejects invalid blank request data         |
| One primary contact              | Partial unique index on `(customerId)` for `PRIMARY`                               | Migration SQL; integration test attempts a second primary                  |
| Chronological history            | `RequestEvent.sequence`, occurred-at index and immutable event rows                | Seed fixture and integration event ordering test                           |
| Repeatable demo data             | Idempotent Prisma seed with bcrypt hashes                                          | `db:seed` command; runtime pending until reachable DB                      |
| Readiness reporting              | `GET /health/ready` executes `SELECT 1` and returns safe 503                       | API unit/e2e tests; database-backed readiness pending live DB              |
| Operational safety               | Guarded `demo:reset`; no destructive default Compose command                       | Script inspection and documentation                                        |
| Cookie authentication            | `AuthService`, signed HS256 JWT, HttpOnly `servicedesk_session` cookie             | Auth e2e login/me/logout and cookie flag assertions                        |
| Server-side session invalidation | `AuthSession` model, hashed token, `revokedAt`, active-user check                  | Auth e2e logout then `/auth/me` returns 401                                |
| CSRF protection                  | Per-browser token cookie/header comparison and trusted-origin check                | Auth e2e missing token and evil origin return 403                          |
| Login abuse protection           | IP/email in-memory failed-attempt limiter                                          | Auth e2e five 401s followed by 429                                         |
| Auth/RBAC decorators             | `@Public`, `@Roles`, `@CurrentUser`, global JWT/Roles guards                       | Auth e2e plus RolesGuard unit tests                                        |
| Protected frontend shell         | AuthProvider, ProtectedRoute, real login screen and role-aware shell identity      | Web tests and production build                                             |
| Service queue                    | `GET /requests` server-side search, filters, pagination, counts and SLA states     | Queue E2E, frontend queue tests and full regression                        |
| Technician queue authorization   | Technician ID scope applied before aggregation and pagination                      | Queue E2E ownership and forbidden detail checks                            |
| SLA deadlines and AC03           | UTC deadline policy, strict overdue comparison and injectable evaluation clock     | SLA boundary tests and demo E2E before/at/after/reset evidence             |
| Local SLA demonstration          | Coordinator-only, CSRF-protected, non-production evaluation override               | Demo clock unit/API tests; persisted deadline and business clock unchanged |

Stage 13 comprehensive acceptance, polish and browser verification remain planned. Browser verification is not claimed for this local-only checkout because the available remote browser cannot reach localhost.

## Stage 13 independent acceptance audit

| Requirement                                 | Implementation/evidence                                                                                            | Status       |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------ |
| AC01: multiple locations and ownership      | Request intake ownership query; `apps/api/test/acceptance.e2e-spec.ts` AC01; direct request/event count comparison | PASS         |
| AC02: resolution and closure rules          | Lifecycle service guards; acceptance AC02; persisted event/version assertions                                      | PASS         |
| AC03: SLA boundaries and terminal exclusion | Injectable `DemoClock`, queue overdue filter, acceptance AC03                                                      | PASS         |
| AC04: idempotent request submission         | Unique `clientRequestId`, fingerprint replay handling, concurrent API acceptance AC04                              | PASS         |
| Browser workflows BROWSER01-BROWSER20       | Local Playwright harness exists; only the desktop/mobile login smoke test was executed                             | NOT VERIFIED |

## Stage 14 security and concurrency audit

| Requirement area                                  | Evidence                                                                   | Status                              |
| ------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------- |
| CSRF and trusted-origin enforcement               | `security-concurrency.e2e-spec.ts` SEC-01 plus authentication E2E coverage | PASS                                |
| Role-based API authorization and safe projections | SEC-02 plus existing customer/request/assignment E2E suites                | PASS                                |
| Session revocation and inactive-user handling     | SEC-03 plus authentication E2E coverage                                    | PASS                                |
| Optimistic concurrency for lifecycle mutations    | CON-01, assignment E2E concurrency and database integration tests          | PASS                                |
| Dependency remediation                            | `docs/security-concurrency.md` and npm audit output                        | PARTIAL: transitive findings remain |
