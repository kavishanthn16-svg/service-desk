# ServiceDesk permissions foundation

The current staff roles are `INTAKE`, `COORDINATOR` and `TECHNICIAN`, stored as a PostgreSQL enum and refreshed from the database on each authenticated request. Stage 03 establishes the enforcement mechanism; it does not expose customer or request operations yet.

| Role        | Stage 03 access                      | Planned Stage 04 scope                                     |
| ----------- | ------------------------------------ | ---------------------------------------------------------- |
| INTAKE      | Authenticated shell and session APIs | Create and triage intake records                           |
| COORDINATOR | Authenticated shell and session APIs | Manage customers/locations, assign work and oversee queues |
| TECHNICIAN  | Authenticated shell and session APIs | View assigned work and record progress/resolution          |

Permission decisions must be server-side. Frontend role-aware navigation is a usability layer only and must never be treated as authorization.
