# Stage 03 requirements traceability

| Requirement                      | Implementation                                                                     | Verification                                                            |
| -------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| PostgreSQL-backed persistence    | `compose.yaml`, Prisma schema and explicit migration                               | Compose config parse; `db:validate`; runtime pending until reachable DB |
| Six core entities                | `User`, `Customer`, `Contact`, `ServiceLocation`, `ServiceRequest`, `RequestEvent` | [erd.md](erd.md); Prisma schema validation                              |
| Stable references                | Database sequences and unique `CU-`/`SR-` reference columns                        | Migration SQL; integration test fixture assertions when DB is available |
| Customer/location ownership      | Composite foreign keys from locations and requests                                 | Migration SQL; integration test rejects mismatched ownership            |
| Request lifecycle integrity      | PostgreSQL lifecycle CHECK constraints plus status fields                          | Migration SQL; integration test rejects invalid blank request data      |
| One primary contact              | Partial unique index on `(customerId)` for `PRIMARY`                               | Migration SQL; integration test attempts a second primary               |
| Chronological history            | `RequestEvent.sequence`, occurred-at index and immutable event rows                | Seed fixture and integration event ordering test                        |
| Repeatable demo data             | Idempotent Prisma seed with bcrypt hashes                                          | `db:seed` command; runtime pending until reachable DB                   |
| Readiness reporting              | `GET /health/ready` executes `SELECT 1` and returns safe 503                       | API unit/e2e tests; database-backed readiness pending live DB           |
| Operational safety               | Guarded `demo:reset`; no destructive default Compose command                       | Script inspection and documentation                                     |
| Cookie authentication            | `AuthService`, signed HS256 JWT, HttpOnly `servicedesk_session` cookie             | Auth e2e login/me/logout and cookie flag assertions                     |
| Server-side session invalidation | `AuthSession` model, hashed token, `revokedAt`, active-user check                  | Auth e2e logout then `/auth/me` returns 401                             |
| CSRF protection                  | Per-browser token cookie/header comparison and trusted-origin check                | Auth e2e missing token and evil origin return 403                       |
| Login abuse protection           | IP/email in-memory failed-attempt limiter                                          | Auth e2e five 401s followed by 429                                      |
| Auth/RBAC decorators             | `@Public`, `@Roles`, `@CurrentUser`, global JWT/Roles guards                       | Auth e2e plus RolesGuard unit tests                                     |
| Protected frontend shell         | AuthProvider, ProtectedRoute, real login screen and role-aware shell identity      | Web tests and production build                                          |

Customer/location/request CRUD, registration, reset emails, OAuth, 2FA, SLA queue behavior and acceptance/security flows beyond the auth boundary remain planned for Stage 04.
