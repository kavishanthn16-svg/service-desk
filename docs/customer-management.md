# Customer management

Customer registration is available to `INTAKE` staff through the authenticated API and web directory. Customer references are database-generated; the customer and primary contact are created in one transaction.

## Contact policy

Email is trimmed and lower-cased before duplicate checks and persistence. Phone values must contain an explicit international country code and are stored as an E.164-style `+` representation. The API rejects ambiguous local numbers rather than guessing a country.

Possible duplicate email or phone values return `409 POSSIBLE_DUPLICATE` with matching customer references and a server-generated contact fingerprint. A second submission must explicitly confirm the exact reviewed normalized contact fingerprint; the API never trusts an unbound boolean alone.

## Endpoints

| Method | Route                   | Roles               | Purpose                               |
| ------ | ----------------------- | ------------------- | ------------------------------------- |
| POST   | `/customers`            | INTAKE              | Create a customer and primary contact |
| GET    | `/customers`            | INTAKE, COORDINATOR | Search, filter and paginate customers |
| GET    | `/customers/:id`        | INTAKE, COORDINATOR | View customer contacts and locations  |
| PATCH  | `/customers/:id`        | INTAKE              | Update customer and primary contact   |
| PATCH  | `/customers/:id/status` | INTAKE              | Activate or deactivate a customer     |

Customers are deactivated with `INACTIVE`; they are never hard-deleted. Existing locations, requests and request history remain available. Later request-intake APIs must reject new requests for inactive customers.
