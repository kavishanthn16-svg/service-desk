# Stage 02 requirements traceability

| Requirement                   | Implementation                                                                     | Verification                                                            |
| ----------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| PostgreSQL-backed persistence | `compose.yaml`, Prisma schema and explicit migration                               | Compose config parse; `db:validate`; runtime pending until reachable DB |
| Six core entities             | `User`, `Customer`, `Contact`, `ServiceLocation`, `ServiceRequest`, `RequestEvent` | [erd.md](erd.md); Prisma schema validation                              |
| Stable references             | Database sequences and unique `CU-`/`SR-` reference columns                        | Migration SQL; integration test fixture assertions when DB is available |
| Customer/location ownership   | Composite foreign keys from locations and requests                                 | Migration SQL; integration test rejects mismatched ownership            |
| Request lifecycle integrity   | PostgreSQL lifecycle CHECK constraints plus status fields                          | Migration SQL; integration test rejects invalid blank request data      |
| One primary contact           | Partial unique index on `(customerId)` for `PRIMARY`                               | Migration SQL; integration test attempts a second primary               |
| Chronological history         | `RequestEvent.sequence`, occurred-at index and immutable event rows                | Seed fixture and integration event ordering test                        |
| Repeatable demo data          | Idempotent Prisma seed with bcrypt hashes                                          | `db:seed` command; runtime pending until reachable DB                   |
| Readiness reporting           | `GET /health/ready` executes `SELECT 1` and returns safe 503                       | API unit/e2e tests; database-backed readiness pending live DB           |
| Operational safety            | Guarded `demo:reset`; no destructive default Compose command                       | Script inspection and documentation                                     |

HTTP authentication, authorization, request CRUD, SLA queue behavior and acceptance/security flows are intentionally outside this stage and remain planned.
