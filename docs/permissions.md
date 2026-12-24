# ServiceDesk permissions foundation

The current staff roles are `INTAKE`, `COORDINATOR` and `TECHNICIAN`, stored as a PostgreSQL enum and refreshed from the database on each authenticated request. Customer operations are now enforced by the existing server-side role guards.

| Role        | Stage 03 access                      | Planned Stage 04 scope                        |
| ----------- | ------------------------------------ | --------------------------------------------- |
| INTAKE      | Authenticated shell and session APIs | Create, read, update and deactivate customers |
| COORDINATOR | Authenticated shell and session APIs | Read customer directory and details           |
| TECHNICIAN  | Authenticated shell and session APIs | No unrestricted customer directory            |

Permission decisions must be server-side. Frontend role-aware navigation is a usability layer only and must never be treated as authorization.

## Service queue

Queue authorization is applied before search, aggregation and pagination. Intake
and coordinators see the office queue; technicians see only requests assigned
to their own user ID, including counts and overdue totals. SLA demonstration
controls are coordinator-only and unavailable unless explicitly enabled in a
non-production local process.
