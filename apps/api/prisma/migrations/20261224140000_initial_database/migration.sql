CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE SEQUENCE IF NOT EXISTS customer_reference_seq START 1;
CREATE SEQUENCE IF NOT EXISTS request_reference_seq START 1;

CREATE TYPE "UserRole" AS ENUM ('INTAKE', 'COORDINATOR', 'TECHNICIAN');
CREATE TYPE "CustomerStatus" AS ENUM ('ACTIVE', 'INACTIVE');
CREATE TYPE "ContactType" AS ENUM ('PRIMARY', 'LOCATION');
CREATE TYPE "RequestStatus" AS ENUM ('NEW', 'TRIAGED', 'ASSIGNED', 'RESOLVED', 'CLOSED');
CREATE TYPE "Priority" AS ENUM ('URGENT', 'NORMAL', 'LOW');
CREATE TYPE "RequestEventType" AS ENUM ('CREATED', 'UPDATED', 'TRIAGED', 'ASSIGNED', 'REASSIGNED', 'PROGRESS', 'RESOLVED', 'CLOSED');

CREATE TABLE "users" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "fullName" VARCHAR(160) NOT NULL,
  "email" VARCHAR(320) NOT NULL,
  "passwordHash" VARCHAR(255) NOT NULL,
  "role" "UserRole" NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "customers" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "reference" VARCHAR(32) NOT NULL DEFAULT ('CU-' || lpad(nextval('customer_reference_seq')::text, 6, '0')),
  "name" VARCHAR(200) NOT NULL,
  "status" "CustomerStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "contacts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "customerId" UUID NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "emailNormalized" VARCHAR(320) NOT NULL,
  "phoneNormalized" VARCHAR(32) NOT NULL,
  "type" "ContactType" NOT NULL,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "contacts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "service_locations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "customerId" UUID NOT NULL,
  "contactId" UUID NOT NULL,
  "label" VARCHAR(120) NOT NULL,
  "address" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "service_locations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "service_requests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "reference" VARCHAR(32) NOT NULL DEFAULT ('SR-' || lpad(nextval('request_reference_seq')::text, 6, '0')),
  "clientRequestId" UUID NOT NULL,
  "payloadFingerprint" CHAR(64) NOT NULL,
  "customerId" UUID NOT NULL,
  "locationId" UUID NOT NULL,
  "createdById" UUID NOT NULL,
  "assignedTechnicianId" UUID,
  "category" VARCHAR(120) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "description" TEXT NOT NULL,
  "priority" "Priority" NOT NULL,
  "status" "RequestStatus" NOT NULL DEFAULT 'NEW',
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  "dueAt" TIMESTAMPTZ(6) NOT NULL,
  "resolvedAt" TIMESTAMPTZ(6),
  "resolutionNotes" TEXT,
  "closedAt" TIMESTAMPTZ(6),
  "version" INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT "service_requests_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "request_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "sequence" BIGSERIAL NOT NULL,
  "requestId" UUID NOT NULL,
  "actorId" UUID NOT NULL,
  "type" "RequestEventType" NOT NULL,
  "previousStatus" "RequestStatus",
  "newStatus" "RequestStatus",
  "note" TEXT,
  "changes" JSONB,
  "occurredAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "request_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "customers_reference_key" ON "customers"("reference");
CREATE UNIQUE INDEX "contacts_customerId_id_key" ON "contacts"("customerId", "id");
CREATE UNIQUE INDEX "service_locations_customerId_id_key" ON "service_locations"("customerId", "id");
CREATE UNIQUE INDEX "service_requests_reference_key" ON "service_requests"("reference");
CREATE UNIQUE INDEX "service_requests_clientRequestId_key" ON "service_requests"("clientRequestId");
CREATE UNIQUE INDEX "request_events_sequence_key" ON "request_events"("sequence");
CREATE UNIQUE INDEX "contacts_one_primary_per_customer" ON "contacts"("customerId") WHERE "type" = 'PRIMARY';

CREATE INDEX "users_role_isActive_idx" ON "users"("role", "isActive");
CREATE INDEX "customers_name_idx" ON "customers"("name");
CREATE INDEX "contacts_emailNormalized_idx" ON "contacts"("emailNormalized");
CREATE INDEX "contacts_phoneNormalized_idx" ON "contacts"("phoneNormalized");
CREATE INDEX "contacts_customerId_type_idx" ON "contacts"("customerId", "type");
CREATE INDEX "service_locations_customerId_idx" ON "service_locations"("customerId");
CREATE INDEX "service_requests_customerId_createdAt_idx" ON "service_requests"("customerId", "createdAt");
CREATE INDEX "service_requests_assignedTechnicianId_status_idx" ON "service_requests"("assignedTechnicianId", "status");
CREATE INDEX "service_requests_status_dueAt_idx" ON "service_requests"("status", "dueAt");
CREATE INDEX "service_requests_priority_status_dueAt_idx" ON "service_requests"("priority", "status", "dueAt");
CREATE INDEX "request_events_requestId_occurredAt_sequence_idx" ON "request_events"("requestId", "occurredAt", "sequence");

ALTER TABLE "users" ADD CONSTRAINT "users_fullName_not_blank" CHECK (btrim("fullName") <> '');
ALTER TABLE "customers" ADD CONSTRAINT "customers_name_not_blank" CHECK (btrim("name") <> '');
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_name_not_blank" CHECK (btrim("name") <> '');
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_email_not_blank" CHECK (btrim("emailNormalized") <> '');
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_phone_not_blank" CHECK (btrim("phoneNormalized") <> '');
ALTER TABLE "service_locations" ADD CONSTRAINT "service_locations_label_not_blank" CHECK (btrim("label") <> '');
ALTER TABLE "service_locations" ADD CONSTRAINT "service_locations_address_not_blank" CHECK (btrim("address") <> '');
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_content_not_blank" CHECK (btrim("category") <> '' AND btrim("title") <> '' AND btrim("description") <> '');
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_version_positive" CHECK ("version" > 0);
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_due_after_creation" CHECK ("dueAt" > "createdAt");
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_lifecycle_consistent" CHECK (
  ("status" IN ('NEW', 'TRIAGED') AND "assignedTechnicianId" IS NULL AND "resolvedAt" IS NULL AND "resolutionNotes" IS NULL AND "closedAt" IS NULL)
  OR ("status" = 'ASSIGNED' AND "assignedTechnicianId" IS NOT NULL AND "resolvedAt" IS NULL AND "resolutionNotes" IS NULL AND "closedAt" IS NULL)
  OR ("status" = 'RESOLVED' AND "assignedTechnicianId" IS NOT NULL AND "resolvedAt" IS NOT NULL AND btrim(COALESCE("resolutionNotes", '')) <> '' AND "closedAt" IS NULL)
  OR ("status" = 'CLOSED' AND "assignedTechnicianId" IS NOT NULL AND "resolvedAt" IS NOT NULL AND btrim(COALESCE("resolutionNotes", '')) <> '' AND "closedAt" IS NOT NULL AND "closedAt" >= "resolvedAt")
);
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_resolution_after_creation" CHECK ("resolvedAt" IS NULL OR "resolvedAt" >= "createdAt");
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_closure_after_creation" CHECK ("closedAt" IS NULL OR "closedAt" >= "createdAt");

ALTER TABLE "contacts" ADD CONSTRAINT "contacts_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "service_locations" ADD CONSTRAINT "service_locations_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "service_locations" ADD CONSTRAINT "service_locations_contact_ownership_fkey" FOREIGN KEY ("customerId", "contactId") REFERENCES "contacts"("customerId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_location_ownership_fkey" FOREIGN KEY ("customerId", "locationId") REFERENCES "service_locations"("customerId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_assignedTechnicianId_fkey" FOREIGN KEY ("assignedTechnicianId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "request_events" ADD CONSTRAINT "request_events_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "service_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "request_events" ADD CONSTRAINT "request_events_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
