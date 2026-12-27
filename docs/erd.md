# ServiceDesk entity relationship diagram

The diagram reflects the Prisma schema and committed PostgreSQL migration. UUIDs identify rows; customer and request references are sequence-backed business identifiers.

```mermaid
erDiagram
    User ||--o{ AuthSession : owns
    User ||--o{ ServiceRequest : creates
    User o|--o{ ServiceRequest : assigned_to
    User ||--o{ RequestEvent : acts
    Customer ||--o{ Contact : has
    Customer ||--o{ ServiceLocation : owns
    Contact o|--o{ ServiceLocation : supports
    Customer ||--o{ ServiceRequest : owns
    ServiceLocation ||--o{ ServiceRequest : serves
    ServiceRequest ||--o{ RequestEvent : records

    User {
        uuid id PK
        varchar fullName
        varchar email UK
        enum role
        boolean isActive
    }
    AuthSession {
        uuid id PK
        uuid userId FK
        char tokenHash UK
        timestamptz expiresAt
        timestamptz revokedAt
    }
    Customer {
        uuid id PK
        varchar reference UK
        varchar name
        enum status
    }
    Contact {
        uuid id PK
        uuid customerId FK
        varchar emailNormalized
        varchar phoneNormalized
        enum type
    }
    ServiceLocation {
        uuid id PK
        uuid customerId FK
        uuid contactId FK
        varchar label
        varchar address
    }
    ServiceRequest {
        uuid id PK
        varchar reference UK
        uuid clientRequestId UK
        uuid customerId FK
        uuid locationId FK
        uuid createdById FK
        uuid assignedTechnicianId FK
        enum priority
        enum status
        timestamptz createdAt
        timestamptz dueAt
        int version
    }
    RequestEvent {
        bigint sequence PK
        uuid requestId FK
        uuid actorId FK
        enum type
        timestamptz occurredAt
    }
```

## Integrity rules outside the diagram

- `ServiceLocation(customerId, contactId)` references the owning customer and its contact together, preventing cross-customer contact use.
- `ServiceRequest(customerId, locationId)` references the owning customer and its location together, preventing cross-customer request intake.
- A partial unique index permits at most one `PRIMARY` contact per customer.
- `clientRequestId`, customer references and request references are unique.
- Lifecycle checks require an assigned technician for `ASSIGNED`, resolution notes and a resolution timestamp for `RESOLVED`, and valid resolution data for `CLOSED`.
- Foreign keys restrict deletion of customers with request history and retain event ownership. Auth sessions cascade only with their owning user.
- `RequestEvent.sequence` and the `(requestId, occurredAt, sequence)` index provide deterministic event ordering.
