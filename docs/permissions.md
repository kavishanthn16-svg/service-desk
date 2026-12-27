# Permission matrix

Permissions are enforced by NestJS route guards and domain-service ownership checks. Frontend navigation is only a usability layer.

| Capability                           | Intake | Coordinator          | Technician        |
| ------------------------------------ | ------ | -------------------- | ----------------- |
| Create/update/deactivate customers   | Yes    | No                   | No                |
| Read customer directory/details      | Yes    | Yes                  | No                |
| Create/read customer-owned locations | Yes    | Read                 | No                |
| Create requests                      | Yes    | No                   | No                |
| Correct NEW/TRIAGED requests         | Yes    | No                   | No                |
| Triage                               | Yes    | No                   | No                |
| View office queue                    | Yes    | Yes                  | No                |
| View assigned work                   | No     | No                   | Own assigned work |
| Assign/reassign technicians          | No     | Yes                  | No                |
| Record progress                      | No     | No                   | Own assigned work |
| Resolve                              | No     | No                   | Own assigned work |
| Close resolved work                  | No     | Yes                  | No                |
| SLA demonstration controls           | No     | Yes, local demo only | No                |

Technicians are scoped to their own assigned request IDs before search, counts, pagination, details and events. Reassignment removes the previous technician's access. The API returns safe user projections and never exposes password hashes or session tokens. See [request lifecycle](request-lifecycle.md) and [security/concurrency](security-concurrency.md).
