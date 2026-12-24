# Request lifecycle

Service requests move through `NEW → TRIAGED → ASSIGNED → RESOLVED → CLOSED`.
Only the operation for the current state is accepted; arbitrary client-supplied
status values are never applied.

```mermaid
stateDiagram-v2
  [*] --> NEW: intake creates request
  NEW --> NEW: intake correction
  NEW --> TRIAGED: intake TRIAGE
  TRIAGED --> TRIAGED: intake correction
  TRIAGED --> ASSIGNED: coordinator ASSIGN
  ASSIGNED --> ASSIGNED: coordinator REASSIGN / technician PROGRESS
  ASSIGNED --> RESOLVED: assigned technician RESOLVE
  RESOLVED --> CLOSED: coordinator CLOSE
```

## Stage 07 operations

`PATCH /requests/:id` accepts `version` plus one or more of `category`,
`title`, `description`, and `priority`. Only intake staff may correct `NEW`
or `TRIAGED` requests. A priority correction recalculates `dueAt` from the
original `createdAt`, preserving the original SLA start. Each effective edit
creates one `UPDATED` event; a no-op does not create misleading history.

`PATCH /requests/:id/status` currently accepts:

```json
{ "action": "TRIAGE", "version": 1 }
```

Triage is intake-only and changes `NEW` to `TRIAGED`.

Stage 08 adds coordinator-only assignment actions:

```json
{ "action": "ASSIGN", "technicianId": "<active-technician-id>", "version": 2 }
```

`ASSIGN` changes `TRIAGED` to `ASSIGNED`; `REASSIGN` keeps the request
`ASSIGNED` while replacing the technician. `GET /requests/technicians` returns
only active users with the `TECHNICIAN` role and never returns password hashes
or session data. Eligibility is checked again inside the assignment transaction.

Stage 09 adds `PROGRESS`, `RESOLVE`, and `CLOSE`:

- The current active assignee may submit a trimmed nonblank `note` with `PROGRESS`; the request stays `ASSIGNED` and receives one event.
- The current active assignee may submit trimmed nonblank `resolutionNotes` with `RESOLVE`; the server sets `resolvedAt`, changes the request to `RESOLVED`, and preserves the original SLA deadline.
- A `COORDINATOR` may submit `CLOSE` only for a persisted `RESOLVED` request with nonblank resolution notes and a resolution timestamp. The server sets `closedAt` and never accepts client timestamps or closure notes.

Progress, resolution, and closure each require the current `version`. The
request update and its event are committed in one transaction, and stale or
unauthorized operations leave the request and history unchanged.

`GET /requests/:id/events` returns the persisted events oldest-first, using the
request visibility rule. Events are immutable through normal application APIs;
the database sequence is the deterministic secondary ordering key when
timestamps are equal.

## Concurrency and transactions

Every mutation reads the expected version and then performs a conditional
`UPDATE ... WHERE id AND version AND status` in the same Prisma transaction as
its event insert. A stale operation returns `409 REQUEST_VERSION_CONFLICT`.
The request update and event are therefore committed or rolled back together.

## Rejected operations

Corrections after assignment, unauthorized role attempts, repeated triage,
stale versions, blank values, unexpected system fields, and invalid transitions
are rejected without changing the request or adding an event.
