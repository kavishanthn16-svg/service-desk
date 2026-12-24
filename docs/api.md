# API notes

The NestJS API runs on `http://localhost:3000` by default and Swagger is available at `/docs`. All browser requests from the web app use `credentials: include`; the browser sends the HttpOnly session cookie automatically.

Authentication endpoints are documented in [authentication.md](authentication.md). Public operational endpoints are `/health`, `/health/ready`, `/docs` and `/auth/csrf`. Unknown routes return the safe standard exception shape without stack traces or database credentials.

Customer endpoints and duplicate-contact behavior are documented in [customer-management.md](customer-management.md). Customer mutations require the existing CSRF token and an `INTAKE` session; directory reads are available to `INTAKE` and `COORDINATOR` sessions.
Service-location ownership and routes are documented in [service-locations.md](service-locations.md).
Request intake, idempotency and SLA behavior are documented in [request-intake.md](request-intake.md).

# Request lifecycle additions

- `PATCH /requests/:id` — intake-only correction of category, title, description, or priority for `NEW`/`TRIAGED` requests. Requires `version`.
- `PATCH /requests/:id/status` — action-based lifecycle mutation. Stage 07 supports `TRIAGE` for intake staff on `NEW` requests.
- `GET /requests/technicians` — coordinator-only list of active eligible technicians.
- `PATCH /requests/:id/status` with `ASSIGN` or `REASSIGN` — coordinator-only transactional assignment mutation.
- `PATCH /requests/:id/status` with `PROGRESS` or `RESOLVE` — current active technician work updates and resolution.
- `PATCH /requests/:id/status` with `CLOSE` — coordinator-only closure of a valid resolved request.
- `GET /requests/:id/events` — chronological request events using the same authorization as request details.
- `GET /requests` — authorized server-side queue with search, filters, pagination, SLA state and filtered counts. See [service-queue.md](service-queue.md).
- `GET /demo/sla/state` and `POST /demo/sla/evaluate` — coordinator-only, local-demo-only evaluation controls. See [demo-guide.md](demo-guide.md).

Both endpoints require the authenticated HTTP-only session and CSRF token.
Stale versions return `409 REQUEST_VERSION_CONFLICT`.
