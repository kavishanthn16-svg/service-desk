# API notes

The NestJS API runs on `http://localhost:3000` by default and Swagger is available at `/docs`. All browser requests from the web app use `credentials: include`; the browser sends the HttpOnly session cookie automatically.

Authentication endpoints are documented in [authentication.md](authentication.md). Public operational endpoints are `/health`, `/health/ready`, `/docs` and `/auth/csrf`. Unknown routes return the safe standard exception shape without stack traces or database credentials.
