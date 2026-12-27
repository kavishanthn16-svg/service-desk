# Reviewer demonstration guide

This guide supports a four-minute local demonstration. It uses fictional seed data and never requires recording a password or session token.

## Prepare

```powershell
$env:DEMO_SEED_PASSWORD = Read-Host 'Local demo password'
npm.cmd run db:up
npm.cmd run db:migrate:deploy
npm.cmd run db:seed
$env:NODE_ENV = 'development'
$env:DEMO_MODE = 'true'
$env:DEMO_CLOCK_ENABLED = 'true'
npm.cmd run dev
```

Open `http://localhost:5173`. Sign in with one of the fictional emails in the README and the password chosen for this shell. Keep the browser window and terminal free of secrets.

## Suggested four-minute flow

| Time      | Demonstration                                                               | Evidence to point out                                  |
| --------- | --------------------------------------------------------------------------- | ------------------------------------------------------ |
| 0:00–0:25 | Introduce ServiceDesk and Intake, Coordinator and Technician roles          | Role-scoped navigation and local architecture          |
| 0:25–1:05 | Open Customers, search a customer, show contacts and locations              | Normalized contact data and customer-owned locations   |
| 1:05–1:40 | Create a request with a location and priority                               | Generated `SR-` reference, status NEW and SLA due time |
| 1:40–2:20 | As Coordinator, triage and assign, then reassign                            | Role authorization and ASSIGNED history events         |
| 2:20–3:00 | As assigned Technician, add progress and try blank resolution, then resolve | Ownership restriction and mandatory resolution notes   |
| 3:00–3:35 | As Coordinator, close the resolved request and open activity history        | Terminal status, timestamps and chronological events   |
| 3:35–4:10 | Use the SLA panel: Before, At, After, then Reset                            | Strict deadline boundary and terminal exclusion        |
| 4:10–4:30 | Show Swagger, test commands and this repository                             | Reproducible technical evidence                        |

## Safe invalid-case evidence

- Submit a request using a location belonging to another customer; the API rejects it and the request/event counts do not change. The reproducible proof is AC01 in `apps/api/test/acceptance.e2e-spec.ts`.
- Submit the same `clientRequestId` twice; the second response replays the original request. Change the business payload with that ID to show `IDEMPOTENCY_CONFLICT`.
- Attempt resolution with blank notes or closure before resolution; the API rejects the action without changing version or history.
- Use the SLA controls on an open request. Before is one second before `dueAt`, At is equality (due, not overdue), and After is one second after `dueAt`.

## Return to normal mode

Click Reset in the SLA panel or restart the API. To clear the current shell:

```powershell
Remove-Item Env:DEMO_MODE -ErrorAction SilentlyContinue
Remove-Item Env:DEMO_CLOCK_ENABLED -ErrorAction SilentlyContinue
$env:NODE_ENV = 'development'
```

The demonstration has not been recorded or published as a video. See [acceptance evidence](acceptance-tests.md) and [test results](test-results.md) for automated evidence.
