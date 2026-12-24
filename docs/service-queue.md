# Service queue

The request inbox is served by `GET /requests`. Filtering and pagination are
performed in PostgreSQL after the role visibility scope is applied, so totals,
status counts and overdue counts never reveal another technician's work.

## Query contract

Supported parameters are `q`, `priority`, `status`, `overdue`, `page`,
`pageSize`, `technicianId`, `sortBy` and `sortOrder`. Search is trimmed,
case-insensitive and covers the request reference, title, category, customer
name and location label. `page` starts at 1, `pageSize` defaults to 10 and is
limited to 100. The default order is `dueAt` ascending with a stable ID
tie-breaker.

The response contains authorized rows, pagination metadata, all five status
counts, the matching overdue-open count and one `evaluatedAt` UTC instant. The
same instant is used for overdue filtering, row SLA state and aggregation.
`overdue=true` means open status (`NEW`, `TRIAGED` or `ASSIGNED`) and strict
`dueAt < evaluatedAt`; a request exactly at its deadline is `due`, not overdue.

Examples:

```text
GET /requests?page=1&pageSize=10
GET /requests?q=aster&priority=URGENT&page=1
GET /requests?status=ASSIGNED&overdue=true&page=1
```

Technicians are scoped to their own assigned request IDs before search,
aggregation and pagination. Coordinators may use `technicianId` for operational
filtering. Invalid enum, boolean and pagination values return HTTP 400.

The frontend stores queue state in URL parameters, debounces search by 300 ms,
resets to page 1 when filters change, and retains the state when opening and
returning from request details.
