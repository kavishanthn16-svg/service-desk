# API notes

The NestJS API runs on `http://localhost:3000` by default and Swagger is available at `/docs`. All browser requests from the web app use `credentials: include`; the browser sends the HttpOnly session cookie automatically.

Authentication endpoints are documented in [authentication.md](authentication.md). Public operational endpoints are `/health`, `/health/ready`, `/docs` and `/auth/csrf`. Unknown routes return the safe standard exception shape without stack traces or database credentials.

Customer endpoints and duplicate-contact behavior are documented in [customer-management.md](customer-management.md). Customer mutations require the existing CSRF token and an `INTAKE` session; directory reads are available to `INTAKE` and `COORDINATOR` sessions.
Service-location ownership and routes are documented in [service-locations.md](service-locations.md).
Request intake, idempotency and SLA behavior are documented in [request-intake.md](request-intake.md).
