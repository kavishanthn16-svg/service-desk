# Requirements traceability

Evidence below maps the implemented assessment behavior to source and executable tests. `PASS` means the cited check was actually run; `NOT RUN` is retained for incomplete browser scenarios.

| ID   | Requirement                                          | Implementation                                          | Evidence                                    | Status |
| ---- | ---------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------- | ------ |
| FR01 | Customer registration and normalized primary contact | `apps/api/src/customers`                                | `customers.e2e-spec.ts`; UI06–UI10          | PASS   |
| FR02 | Duplicate contact warning and explicit confirmation  | Customer service duplicate fingerprint flow             | `customers.e2e-spec.ts` duplicate cases     | PASS   |
| FR03 | Multiple customer-owned locations                    | `apps/api/src/locations`; composite ownership FK        | `locations.e2e-spec.ts`; DB ownership tests | PASS   |
| FR04 | Request intake with unique reference and SLA         | `requests.service.ts`, sequence migration, `SlaService` | `requests.e2e-spec.ts`; DB-TEST-01          | PASS   |
| FR05 | Idempotent repeated request submission               | `clientRequestId` and payload fingerprint               | AC04 acceptance test; request E2E           | PASS   |
| FR06 | Triage, assignment, reassignment and progress        | Action-based request lifecycle service                  | lifecycle, triage and assignment E2E        | PASS   |
| FR07 | Technician resolution and coordinator closure        | Resolution notes and role checks                        | resolution E2E; AC02                        | PASS   |
| FR08 | Search, filtering, pagination and status counts      | Queue service and URL-driven React queue                | queue E2E and frontend queue tests          | PASS   |
| FR09 | Dynamic SLA boundaries and demo clock                | `SlaService`, `DemoClock`, demo controller              | SLA unit/E2E; AC03                          | PASS   |
| FR10 | Auditable chronological request history              | `RequestEvent` with sequence ordering                   | history E2E; database event test            | PASS   |
| FR11 | Authentication, CSRF and role authorization          | Auth module, sessions and guards                        | auth/security E2E and guard unit tests      | PASS   |
| FR12 | Responsive application interface                     | React/Tailwind shared shell and screens                 | UI01–UI24; 9 frontend tests                 | PASS   |
| FR13 | Database integrity and rollback                      | Prisma migration constraints and transactions           | 17 PostgreSQL integration tests             | PASS   |

## Mandatory acceptance criteria

| ID   | Preconditions and action                                                                    | Expected / actual evidence                                                                                              | Status |
| ---- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------ |
| AC01 | Seeded test DB; create requests for two locations and submit a cross-customer location      | Independent requests succeed; forged ownership is rejected; request/event counts remain unchanged                       | PASS   |
| AC02 | Use assigned technician and coordinator across resolve/close actions                        | Missing notes, wrong owner and premature close are rejected; valid resolve/close persist required notes and events      | PASS   |
| AC03 | Coordinator demo clock evaluates one open request before, at and after `dueAt`              | States are upcoming/due/overdue at strict boundaries; terminal work is excluded and persisted deadline is unchanged     | PASS   |
| AC04 | Replay identical `clientRequestId`, change its payload, and submit the same ID concurrently | Replay returns original identity, changed payload conflicts, concurrent responses are 200/201 for one persisted request | PASS   |

## Browser boundary

UI01–UI24 passed in local Chromium, including responsive checks. UI25–UI30 remain `test.fixme` and were not run because controlled fault, demo-clock and multi-context browser fixtures were not enabled. They are not claimed as passing. See [test results](test-results.md) and [acceptance tests](acceptance-tests.md).
