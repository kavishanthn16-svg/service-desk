# Stage 03 authentication

ServiceDesk uses a server-side session model with a signed JWT transport cookie.

## API contract

| Method | Route          | Access               | Purpose                                                                           |
| ------ | -------------- | -------------------- | --------------------------------------------------------------------------------- |
| GET    | `/auth/csrf`   | Public               | Issues a short-lived per-browser CSRF token cookie and returns the matching token |
| POST   | `/auth/login`  | Public + CSRF        | Validates an active staff account and creates a session                           |
| GET    | `/auth/me`     | Authenticated        | Returns the safe current user profile                                             |
| POST   | `/auth/logout` | Authenticated + CSRF | Revokes the current session and clears the cookie                                 |

The session cookie is `HttpOnly`, `SameSite=Lax`, path `/`, and `Secure` in production. The raw token is never stored in PostgreSQL; `auth_sessions.tokenHash` stores a SHA-256 digest. Every authenticated request verifies the JWT signature, issuer, audience, session row, expiry, revocation state and current user activity.

State-changing requests require the `X-CSRF-Token` header to match the non-HttpOnly `servicedesk_csrf` cookie and, when supplied, an exact `Origin` match with `FRONTEND_URL`. The web client obtains the CSRF token before login and logout. This is intentionally a same-origin browser policy, not a claim that CORS alone is CSRF protection.

Failed login attempts are rate limited in memory by client IP and normalized email. The default is five attempts per minute. Successful authentication clears that key. This limiter is deliberately local-process state and should be replaced with a shared store before horizontal production scaling.

## Seeded demo users

The seed creates these fictional accounts:

- `intake@example.com` — INTAKE
- `coordinator@example.com` — COORDINATOR
- `technician1@example.com` — TECHNICIAN
- `technician2@example.com` — TECHNICIAN
- `inactive@example.com` — inactive TECHNICIAN

Set `DEMO_SEED_PASSWORD` locally before seeding if a different demo password is desired. Password hashes are the only password values persisted.

## Frontend behavior

The web app never stores a JWT in local storage, session storage or application state. `AuthProvider` restores `/auth/me` on startup, `ProtectedRoute` redirects unauthenticated visitors to `/login`, and the shell displays the authenticated name and role. Logout calls the revocation endpoint and clears the query state. Customer, request and settings navigation remains visibly unavailable until its later stage.

## Role foundation

`@Public()` opts a route out of the global JWT guard. `@Roles(UserRole...)` declares allowed roles and `@CurrentUser()` supplies the verified database-backed user. `RolesGuard` is globally registered and returns 401 for missing authentication and 403 for an authenticated user without the required role. Stage 03 has no production business route requiring a role yet; the guard is covered directly by tests and is ready for Stage 04 controllers.
