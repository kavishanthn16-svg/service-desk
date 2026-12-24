# Request intake and SLA

`INTAKE` staff create requests through `POST /requests`. The request and its initial `CREATED` event are committed in one transaction. The API owns the reference, timestamps, status, creator, due time and event history; unexpected system fields are rejected by the global validation pipe.

The SLA policy is UTC elapsed time: `URGENT` is 4 hours, `NORMAL` is 24 hours and `LOW` is 72 hours. Overdue uses a strict `now > dueAt` comparison and only applies to `NEW`, `TRIAGED` and `ASSIGNED` requests. The clock is injected so boundary tests remain deterministic.

Every submission carries a UUID `clientRequestId`. Identical retries return the original reference with HTTP 200; a changed payload returns `409 IDEMPOTENCY_CONFLICT`; concurrent identical requests use the database uniqueness constraint and produce one request and one initial event.

| Method | Route           | Roles                                    | Purpose                           |
| ------ | --------------- | ---------------------------------------- | --------------------------------- |
| POST   | `/requests`     | INTAKE                                   | Create or safely replay a request |
| GET    | `/requests`     | INTAKE, COORDINATOR, TECHNICIAN          | List authorized requests          |
| GET    | `/requests/:id` | INTAKE, COORDINATOR, assigned TECHNICIAN | View a request and event history  |
