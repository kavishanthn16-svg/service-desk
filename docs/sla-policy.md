# SLA policy

ServiceDesk calculates deadlines in UTC from the persisted `createdAt`:

- `URGENT`: 4 elapsed hours
- `NORMAL`: 24 elapsed hours
- `LOW`: 72 elapsed hours

Only `NEW`, `TRIAGED` and `ASSIGNED` requests are open SLA work. A request is
`overdue` only when `evaluatedAt > dueAt`; equality is `due`, not overdue.
`RESOLVED` and `CLOSED` are always complete and are excluded from overdue open
work. Priority corrections recalculate `dueAt` from the original creation
instant, while assignment and progress preserve it.

`GET /requests` captures one authoritative evaluation instant and uses it for
overdue filtering, status counts, row state and the returned `evaluatedAt`.
The frontend never determines authoritative overdue state from its browser
clock.

## AC03 evidence

The `SlaService` boundary tests cover all three priorities, each open status,
one millisecond before, exactly at and one millisecond after the deadline, and
terminal exclusions. `demo-sla.e2e-spec.ts` verifies the actual PostgreSQL-backed
queue transitions for one seeded request to upcoming, due and overdue while
asserting that its persisted deadline is unchanged.
