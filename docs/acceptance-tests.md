# Stage 13 acceptance evidence

The reproducible acceptance suite runs against `TEST_DATABASE_URL`. The setup command applies migrations and runs the deterministic seed before the tests; created request fixtures are removed after each scenario.

Command (the command resets only the guarded `service_desk_test` database before seeding):

```powershell
npm run db:up
npm run test:acceptance
```

## Summary

| Test ID | Assessment requirement                              | Actor                               | Result | Evidence                                                                                                                                                                                        |
| ------- | --------------------------------------------------- | ----------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC01    | Multiple customer locations and ownership isolation | Intake                              | PASS   | `apps/api/test/acceptance.e2e-spec.ts` creates requests for A1/A2, rejects A with Birch's location, and compares request/event counts before and after.                                         |
| AC02    | Resolution notes and closure authorization          | Intake, coordinator, Technician A/B | PASS   | The acceptance test rejects blank resolution, wrong technician resolution, premature/technician closure and duplicate closure; it verifies final timestamps, notes, version and event sequence. |
| AC03    | Exact SLA boundary and terminal exclusion           | Coordinator                         | PASS   | The isolated API test evaluates before, at and after the seeded deadline, verifies the persisted `dueAt` is unchanged, and checks overdue filtering excludes terminal work.                     |
| AC04    | Idempotent client request submission                | Intake                              | PASS   | Identical replay returns the original identity, changed payload conflicts, and two independent simultaneous HTTP submissions produce one request and one `CREATED` event.                       |

## Browser evidence

`playwright.config.ts`, `tests/e2e/smoke.spec.ts` and `npm run test:browser` provide the local browser harness. The desktop and mobile-emulation smoke test passed in Chromium (2 tests). The complete BROWSER01–BROWSER20 workflow matrix was not implemented or executed in this stage, so those workflow IDs remain **Not verified**. No public tunnel or remote deployment was used.

## Limitations

The acceptance suite verifies API and database behavior directly. The final review executed 30 real local browser workflows in desktop and mobile projects, covering login, role-aware shell navigation, customer directory/details/forms, request queue/details/edit, responsive behavior, accessibility, CSRF rejection, SLA demonstration, mutation rollback, idempotent concurrency and the complete cross-role lifecycle. Before/after screenshot evidence is retained locally under the ignored `artifacts/ui-review/` directory.
