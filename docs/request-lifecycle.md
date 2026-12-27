# Request lifecycle

Requests follow `NEW -> TRIAGED -> ASSIGNED -> RESOLVED -> CLOSED`. The API accepts named actions rather than arbitrary client status values.

```mermaid
stateDiagram-v2
  [*] --> NEW: Intake creates
  NEW --> NEW: Intake corrects
  NEW --> TRIAGED: Intake triage
  TRIAGED --> TRIAGED: Intake corrects
  TRIAGED --> ASSIGNED: Coordinator assigns
  ASSIGNED --> ASSIGNED: Coordinator reassigns / technician progresses
  ASSIGNED --> RESOLVED: Assigned technician resolves with notes
  RESOLVED --> CLOSED: Coordinator closes
```

| Current  | Action   | Role               | Required input                         | Result/event          | Rejection examples                  |
| -------- | -------- | ------------------ | -------------------------------------- | --------------------- | ----------------------------------- |
| NEW      | Correct  | Intake             | `version` and changed fields           | NEW / UPDATED         | Assigned or terminal request        |
| NEW      | TRIAGE   | Intake             | `version`                              | TRIAGED / TRIAGED     | Stale version or wrong state        |
| TRIAGED  | Correct  | Intake             | `version` and changed fields           | TRIAGED / UPDATED     | Assigned request or no-op           |
| TRIAGED  | ASSIGN   | Coordinator        | `version`, active technician           | ASSIGNED / ASSIGNED   | Inactive/unknown technician         |
| ASSIGNED | REASSIGN | Coordinator        | `version`, different active technician | ASSIGNED / REASSIGNED | Same technician or stale version    |
| ASSIGNED | PROGRESS | Current technician | `version`, nonblank note               | ASSIGNED / PROGRESS   | Non-owner or blank note             |
| ASSIGNED | RESOLVE  | Current technician | `version`, nonblank resolution notes   | RESOLVED / RESOLVED   | Non-owner or missing notes          |
| RESOLVED | CLOSE    | Coordinator        | `version`                              | CLOSED / CLOSED       | Premature, duplicate or stale close |

Corrections before assignment preserve `createdAt` and recalculate a changed priority deadline from that original instant. Assignment, reassignment and progress never restart the SLA. Resolution and closure timestamps are assigned by the server.

Every mutation requires the current optimistic `version` and writes the row plus event in one Prisma transaction. A conflict returns `409 REQUEST_VERSION_CONFLICT`; the request version, status and event count remain unchanged. Event history is oldest-first and ordered by timestamp plus sequence. Terminal requests cannot be mutated.
