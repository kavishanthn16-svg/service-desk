# ServiceDesk entity relationship diagram

```mermaid
erDiagram
    User ||--o{ ServiceRequest : creates
    User ||--o{ ServiceRequest : assigned_to
    User ||--o{ RequestEvent : acts
    Customer ||--o{ Contact : has
    Customer ||--o{ ServiceLocation : has
    Contact o|--o{ ServiceLocation : supports
    Customer ||--o{ ServiceRequest : owns
    ServiceLocation ||--o{ ServiceRequest : serves
    ServiceRequest ||--o{ RequestEvent : records

    User {
        uuid id PK
        string email UK
        string fullName
        enum role
        boolean isActive
    }
    Customer {
        uuid id PK
        string reference UK
        string name
        enum status
    }
    Contact {
        uuid id PK
        uuid customerId FK
        string name
        string emailNormalized
        string phoneNormalized
        enum type
    }
    ServiceLocation {
        uuid id PK
        uuid customerId FK
        uuid contactId FK
        string label
        string address
    }
    ServiceRequest {
        uuid id PK
        string reference UK
        uuid clientRequestId UK
        uuid customerId FK
        uuid locationId FK
        uuid createdById FK
        uuid assignedToId FK
        enum priority
        enum status
        timestamptz dueAt
    }
    RequestEvent {
        bigint sequence PK
        uuid requestId FK
        uuid actorId FK
        enum type
        timestamptz occurredAt
    }
```
