# Service locations

Service locations belong to the customer in the route. The API creates a location contact and service location in one transaction, normalizing the contact before persistence. The composite foreign key on `(customerId, contactId)` prevents a location from using another customer's contact.

| Method | Route                                          | Roles               | Purpose                                |
| ------ | ---------------------------------------------- | ------------------- | -------------------------------------- |
| POST   | `/customers/:customerId/locations`             | INTAKE              | Create a location and location contact |
| GET    | `/customers/:customerId/locations`             | INTAKE, COORDINATOR | List customer-owned locations          |
| GET    | `/customers/:customerId/locations/:locationId` | INTAKE, COORDINATOR | Read one customer-owned location       |

Inactive customers cannot receive new locations. Existing locations remain preserved when a customer is deactivated.
