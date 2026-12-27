# API guide

Base URL: `http://localhost:3000`. Swagger is available at `/docs`. The API returns JSON with `{ statusCode, code, message, ... }`; stack traces and database credentials are not returned.

## Authentication and CSRF

| Method | Route          | Access               | Purpose                                |
| ------ | -------------- | -------------------- | -------------------------------------- |
| GET    | `/auth/csrf`   | Public               | Issues the CSRF cookie and token       |
| POST   | `/auth/login`  | Public + CSRF        | Creates the HTTP-only session cookie   |
| GET    | `/auth/me`     | Authenticated        | Returns the safe current staff profile |
| POST   | `/auth/logout` | Authenticated + CSRF | Revokes the server-side session        |

Call `/auth/csrf` first, retain its cookie and returned token, send `credentials: include`, and add `X-CSRF-Token` to state-changing calls. The supplied `Origin` must match `FRONTEND_URL`.

## Customers and locations

| Method | Route                              | Role                | Purpose                             |
| ------ | ---------------------------------- | ------------------- | ----------------------------------- |
| POST   | `/customers`                       | INTAKE              | Create customer and primary contact |
| GET    | `/customers?search=&status=&page=` | INTAKE, COORDINATOR | Search and paginate directory       |
| GET    | `/customers/:id`                   | INTAKE, COORDINATOR | Read contacts and locations         |
| PATCH  | `/customers/:id`                   | INTAKE              | Update customer/contact fields      |
| PATCH  | `/customers/:id/status`            | INTAKE              | Activate or deactivate customer     |
| POST   | `/customers/:customerId/locations` | INTAKE              | Create owned location/contact       |
| GET    | `/customers/:customerId/locations` | INTAKE, COORDINATOR | List owned locations                |

Customer body example: `{ "name": "Aster Services", "contactName": "Aster Main Contact", "email": "aster@example.com", "phone": "+94770000001" }`. Email is trimmed/lowercased and phone is normalized to an international `+` form. Possible duplicates return `409 POSSIBLE_DUPLICATE` and require the returned fingerprint for explicit confirmation. Cross-customer associations do not create partial rows.

## Requests

| Method | Route                                           | Role                            | Purpose                                       |
| ------ | ----------------------------------------------- | ------------------------------- | --------------------------------------------- |
| POST   | `/requests`                                     | INTAKE                          | Create or safely replay an idempotent request |
| GET    | `/requests?q=&priority=&status=&overdue=&page=` | INTAKE, COORDINATOR, TECHNICIAN | Scoped queue, counts and SLA state            |
| GET    | `/requests/technicians`                         | COORDINATOR                     | List active eligible technicians              |
| GET    | `/requests/:id`                                 | Authorized user                 | Read request and history                      |
| GET    | `/requests/:id/events`                          | Authorized user                 | Read chronological events                     |
| PATCH  | `/requests/:id`                                 | INTAKE                          | Correct NEW/TRIAGED request with `version`    |
| PATCH  | `/requests/:id/status`                          | Action-specific                 | Apply lifecycle action with `version`         |

Create body fields are `customerId`, `locationId`, `priority`, `category`, `title`, `description` and UUID `clientRequestId`. First create returns `201`; identical replay returns `200` with the original identity; changed replay returns `409 IDEMPOTENCY_CONFLICT`. Request and `CREATED` event commit together.

## Lifecycle actions

| Action     | Role and precondition       | Required fields                            | Result         |
| ---------- | --------------------------- | ------------------------------------------ | -------------- |
| `TRIAGE`   | INTAKE, `NEW`               | `version`                                  | `TRIAGED`      |
| `ASSIGN`   | COORDINATOR, `TRIAGED`      | `version`, active `technicianId`           | `ASSIGNED`     |
| `REASSIGN` | COORDINATOR, `ASSIGNED`     | `version`, different active `technicianId` | New owner      |
| `PROGRESS` | Current assigned TECHNICIAN | `version`, nonblank `note`                 | Progress event |
| `RESOLVE`  | Current assigned TECHNICIAN | `version`, nonblank `resolutionNotes`      | `RESOLVED`     |
| `CLOSE`    | COORDINATOR, `RESOLVED`     | `version`                                  | `CLOSED`       |

## SLA demonstration

`GET /demo/sla/state` and `POST /demo/sla/evaluate` are coordinator-only, CSRF-protected local controls for `before`, `at`, `after` and `reset`. They return `404` unless non-production demo flags are enabled and never alter `dueAt`.

## Common rejected mutations

| Situation                          | Result                         | Persistence guarantee            |
| ---------------------------------- | ------------------------------ | -------------------------------- |
| Missing/invalid DTO field          | `400`                          | No row/event                     |
| Missing CSRF or untrusted origin   | `403`                          | State unchanged                  |
| Wrong role or technician ownership | `403`                          | No protected mutation            |
| Invalid lifecycle transition       | `409`                          | No event appended                |
| Blank resolution notes             | `400`/`409`                    | Status/version/history unchanged |
| Stale `version`                    | `409 REQUEST_VERSION_CONFLICT` | Loser has no event               |
| Changed duplicate idempotency key  | `409 IDEMPOTENCY_CONFLICT`     | Original unchanged               |
| Same-version concurrent assignment | One `200`, one `409`           | One assignment/event persists    |

See `apps/api/test/` for executable contract evidence. Never publish real credentials or session tokens.
