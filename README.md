# ServiceDesk

ServiceDesk is a customer and service request management system for a field service team. This repository is being developed as the Neirah Tech Solution SE-03 internship assessment.

## Stage 01 status

The project foundation is implemented: an npm workspace monorepo, a NestJS API with a documented health endpoint, and a React application shell with a real API availability check. Database, authentication, customer records, service locations, service requests, lifecycle rules and SLA monitoring are intentionally scheduled for later stages.

## Technology and architecture

- React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui conventions, React Router and TanStack Query
- NestJS 11, TypeScript, class-validator, Helmet and Swagger/OpenAPI
- Planned: PostgreSQL with Prisma, HTTP-only cookie sessions and role-based NestJS guards
- Modular monolith in an npm workspace with separate `apps/web` and `apps/api` applications

See [docs/architecture.md](docs/architecture.md) for the planned boundaries and request lifecycle.

## Prerequisites

- Node.js 22 or newer
- npm 10 or newer
- Docker Desktop is recommended for the database stage; it is not required by Stage 01

## Installation and configuration

```powershell
npm ci
Copy-Item .env.example .env
```

The backend reads `PORT`, `FRONTEND_URL` and `NODE_ENV`. The frontend reads `VITE_API_BASE_URL`; Vite variables are public configuration only and must never contain secrets.

## Development commands

```powershell
npm run dev
npm run dev:api
npm run dev:web
npm run build
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run format:check
```

Useful URLs: frontend `http://localhost:5173`, backend `http://localhost:3000`, health `http://localhost:3000/health`, Swagger `http://localhost:3000/docs`.

## Repository structure

```text
apps/
  api/       NestJS backend, health module and API tests
  web/       React/Vite frontend shell and UI tests
docs/        Architecture and AI disclosure
.env.example
package.json
package-lock.json
```

## Known limitations and upcoming stages

Stage 01 does not persist data or authenticate users. The next stage adds PostgreSQL and Prisma. Subsequent stages add authentication, customer/location management, request intake, triage, assignment, resolution, history, queue filtering, SLA monitoring and acceptance/security tests. Private assessment PDFs under `assessment/` remain local and ignored.

See [docs/ai-disclosure.md](docs/ai-disclosure.md) for the assistance disclosure.
