import { createHash } from 'node:crypto';
import { hashSync } from 'bcryptjs';
import {
  ContactType,
  CustomerStatus,
  PrismaClient,
  Priority,
  RequestEventType,
  RequestStatus,
  UserRole,
} from '@prisma/client';

const prisma = new PrismaClient();
const configuredDemoPassword = process.env.DEMO_SEED_PASSWORD;
if (!configuredDemoPassword) {
  throw new Error('DEMO_SEED_PASSWORD must be set before running the seed');
}
const demoPassword: string = configuredDemoPassword;
const baseline = new Date('2026-12-23T12:00:00.000Z');

const staffFixtures = [
  { fullName: 'Iris Intake', email: 'intake@example.com', role: UserRole.INTAKE, isActive: true },
  {
    fullName: 'Cora Coordinator',
    email: 'coordinator@example.com',
    role: UserRole.COORDINATOR,
    isActive: true,
  },
  {
    fullName: 'Tia Technician',
    email: 'technician1@example.com',
    role: UserRole.TECHNICIAN,
    isActive: true,
  },
  {
    fullName: 'Theo Technician',
    email: 'technician2@example.com',
    role: UserRole.TECHNICIAN,
    isActive: true,
  },
  {
    fullName: 'Nia Inactive',
    email: 'inactive@example.com',
    role: UserRole.TECHNICIAN,
    isActive: false,
  },
];

function fingerprint(payload: unknown) {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function contactEmail(value: string) {
  return value.trim().toLowerCase();
}
function contactPhone(value: string) {
  return `+${value.replace(/\D/g, '')}`;
}

async function ensureUser(fixture: (typeof staffFixtures)[number]) {
  const existing = await prisma.user.findUnique({ where: { email: fixture.email } });
  if (existing) return existing;
  return prisma.user.create({
    data: {
      ...fixture,
      email: contactEmail(fixture.email),
      passwordHash: hashSync(demoPassword, 10),
    },
  });
}

async function ensureCustomer(reference: string, name: string) {
  const existing = await prisma.customer.findUnique({ where: { reference } });
  if (existing) return existing;
  return prisma.customer.create({ data: { reference, name, status: CustomerStatus.ACTIVE } });
}

async function ensureContact(
  customerId: string,
  data: { name: string; email: string; phone: string; type: ContactType },
) {
  const existing = await prisma.contact.findFirst({ where: { customerId, type: data.type } });
  if (existing) return existing;
  return prisma.contact.create({
    data: {
      customerId,
      name: data.name,
      emailNormalized: contactEmail(data.email),
      phoneNormalized: contactPhone(data.phone),
      type: data.type,
    },
  });
}

async function ensureLocation(
  customerId: string,
  label: string,
  address: string,
  contactId: string,
) {
  const existing = await prisma.serviceLocation.findFirst({ where: { customerId, label } });
  if (existing) return existing;
  return prisma.serviceLocation.create({ data: { customerId, contactId, label, address } });
}

type RequestFixture = {
  reference: string;
  clientRequestId: string;
  customerId: string;
  locationId: string;
  createdById: string;
  assignedTechnicianId?: string;
  category: string;
  title: string;
  description: string;
  priority: Priority;
  status: RequestStatus;
  createdAt: string;
  dueAt: string;
  resolvedAt?: string;
  resolutionNotes?: string;
  closedAt?: string;
  events: Array<{
    type: RequestEventType;
    occurredAt: string;
    previousStatus?: RequestStatus;
    newStatus?: RequestStatus;
    note?: string;
    changes?: object;
  }>;
};

async function ensureRequest(fixture: RequestFixture) {
  const existing = await prisma.serviceRequest.findUnique({
    where: { reference: fixture.reference },
  });
  if (existing) return existing;
  const payload = {
    customerId: fixture.customerId,
    locationId: fixture.locationId,
    category: fixture.category,
    title: fixture.title,
    description: fixture.description,
    priority: fixture.priority,
    clientRequestId: fixture.clientRequestId,
  };
  const request = await prisma.serviceRequest.create({
    data: {
      reference: fixture.reference,
      clientRequestId: fixture.clientRequestId,
      payloadFingerprint: fingerprint(payload),
      customerId: fixture.customerId,
      locationId: fixture.locationId,
      createdById: fixture.createdById,
      assignedTechnicianId: fixture.assignedTechnicianId,
      category: fixture.category,
      title: fixture.title,
      description: fixture.description,
      priority: fixture.priority,
      status: fixture.status,
      createdAt: new Date(fixture.createdAt),
      updatedAt: new Date(fixture.createdAt),
      dueAt: new Date(fixture.dueAt),
      resolvedAt: fixture.resolvedAt ? new Date(fixture.resolvedAt) : undefined,
      resolutionNotes: fixture.resolutionNotes,
      closedAt: fixture.closedAt ? new Date(fixture.closedAt) : undefined,
    },
  });
  await prisma.requestEvent.createMany({
    data: fixture.events.map((event) => ({
      requestId: request.id,
      actorId: fixture.createdById,
      type: event.type,
      previousStatus: event.previousStatus,
      newStatus: event.newStatus,
      note: event.note,
      changes: event.changes,
      occurredAt: new Date(event.occurredAt),
    })),
  });
  return request;
}

async function main() {
  const users = Object.fromEntries(
    (await Promise.all(staffFixtures.map(ensureUser))).map((user) => [user.email, user]),
  );
  const aster = await ensureCustomer('CU-000001', 'Aster Services');
  const birch = await ensureCustomer('CU-000002', 'Birch Enterprises');
  const cedar = await ensureCustomer('CU-000003', 'Cedar Solutions');
  const asterPrimary = await ensureContact(aster.id, {
    name: 'Aster Main Contact',
    email: 'aster@example.com',
    phone: '+94770000001',
    type: ContactType.PRIMARY,
  });
  const birchPrimary = await ensureContact(birch.id, {
    name: 'Birch Main Contact',
    email: 'birch@example.com',
    phone: '+94770000002',
    type: ContactType.PRIMARY,
  });
  const cedarPrimary = await ensureContact(cedar.id, {
    name: 'Cedar Main Contact',
    email: 'cedar@example.com',
    phone: '+94770000003',
    type: ContactType.PRIMARY,
  });
  const a1Contact = await ensureContact(aster.id, {
    name: 'Aster Office Contact',
    email: 'aster-office@example.com',
    phone: '+94770000101',
    type: ContactType.LOCATION,
  });
  const a2Contact = await ensureContact(aster.id, {
    name: 'Aster Warehouse Contact',
    email: 'aster-warehouse@example.com',
    phone: '+94770000102',
    type: ContactType.LOCATION,
  });
  const b1Contact = await ensureContact(birch.id, {
    name: 'Birch Branch Contact',
    email: 'birch-branch@example.com',
    phone: '+94770000201',
    type: ContactType.LOCATION,
  });
  const c1Contact = await ensureContact(cedar.id, {
    name: 'Cedar Centre Contact',
    email: 'cedar-centre@example.com',
    phone: '+94770000301',
    type: ContactType.LOCATION,
  });
  await ensureLocation(aster.id, 'A1', '1 Fictional Avenue, Colombo', a1Contact.id);
  await ensureLocation(aster.id, 'A2', '2 Fictional Avenue, Colombo', a2Contact.id);
  await ensureLocation(birch.id, 'B1', '3 Fictional Road, Kandy', b1Contact.id);
  await ensureLocation(cedar.id, 'C1', '4 Fictional Street, Galle', c1Contact.id);
  const a1 = await prisma.serviceLocation.findFirstOrThrow({
    where: { customerId: aster.id, label: 'A1' },
  });
  const a2 = await prisma.serviceLocation.findFirstOrThrow({
    where: { customerId: aster.id, label: 'A2' },
  });
  const b1 = await prisma.serviceLocation.findFirstOrThrow({
    where: { customerId: birch.id, label: 'B1' },
  });
  const c1 = await prisma.serviceLocation.findFirstOrThrow({
    where: { customerId: cedar.id, label: 'C1' },
  });
  const intake = users['intake@example.com'];
  const technician1 = users['technician1@example.com'];
  const technician2 = users['technician2@example.com'];
  const common = { createdById: intake.id };
  await ensureRequest({
    reference: 'SR-000001',
    clientRequestId: '00000000-0000-4000-8000-000000000001',
    customerId: aster.id,
    locationId: a1.id,
    ...common,
    category: 'Repair',
    title: 'Pump inspection',
    description: 'Inspect the pump near the inlet.',
    priority: Priority.URGENT,
    status: RequestStatus.NEW,
    createdAt: '2026-12-23T08:00:01.000Z',
    dueAt: '2026-12-23T12:00:01.000Z',
    events: [
      {
        type: RequestEventType.CREATED,
        occurredAt: '2026-12-23T08:00:01.000Z',
        newStatus: RequestStatus.NEW,
      },
    ],
  });
  await ensureRequest({
    reference: 'SR-000002',
    clientRequestId: '00000000-0000-4000-8000-000000000002',
    customerId: aster.id,
    locationId: a2.id,
    ...common,
    category: 'Maintenance',
    title: 'Warehouse service',
    description: 'Review the warehouse service panel.',
    priority: Priority.NORMAL,
    status: RequestStatus.TRIAGED,
    createdAt: '2026-12-22T12:00:00.000Z',
    dueAt: '2026-12-23T12:00:00.000Z',
    events: [
      {
        type: RequestEventType.CREATED,
        occurredAt: '2026-12-22T12:00:00.000Z',
        newStatus: RequestStatus.NEW,
      },
      {
        type: RequestEventType.TRIAGED,
        occurredAt: '2026-12-22T12:05:00.000Z',
        previousStatus: RequestStatus.NEW,
        newStatus: RequestStatus.TRIAGED,
      },
    ],
  });
  await ensureRequest({
    reference: 'SR-000003',
    clientRequestId: '00000000-0000-4000-8000-000000000003',
    customerId: birch.id,
    locationId: b1.id,
    ...common,
    assignedTechnicianId: technician1.id,
    category: 'Repair',
    title: 'Branch outage',
    description: 'Investigate intermittent power loss.',
    priority: Priority.LOW,
    status: RequestStatus.ASSIGNED,
    createdAt: '2026-12-20T11:59:59.000Z',
    dueAt: '2026-12-23T11:59:59.000Z',
    events: [
      {
        type: RequestEventType.CREATED,
        occurredAt: '2026-12-20T11:59:59.000Z',
        newStatus: RequestStatus.NEW,
      },
      {
        type: RequestEventType.TRIAGED,
        occurredAt: '2026-12-20T12:05:00.000Z',
        previousStatus: RequestStatus.NEW,
        newStatus: RequestStatus.TRIAGED,
      },
      {
        type: RequestEventType.ASSIGNED,
        occurredAt: '2026-12-20T12:10:00.000Z',
        previousStatus: RequestStatus.TRIAGED,
        newStatus: RequestStatus.ASSIGNED,
        changes: { technicianId: technician1.id },
      },
    ],
  });
  await ensureRequest({
    reference: 'SR-000004',
    clientRequestId: '00000000-0000-4000-8000-000000000004',
    customerId: cedar.id,
    locationId: c1.id,
    ...common,
    assignedTechnicianId: technician2.id,
    category: 'Repair',
    title: 'Centre valve repair',
    description: 'Replace the worn centre valve.',
    priority: Priority.URGENT,
    status: RequestStatus.RESOLVED,
    createdAt: '2026-12-22T06:00:00.000Z',
    dueAt: '2026-12-22T10:00:00.000Z',
    resolvedAt: '2026-12-22T09:30:00.000Z',
    resolutionNotes: 'Valve replaced and tested.',
    events: [
      {
        type: RequestEventType.CREATED,
        occurredAt: '2026-12-22T06:00:00.000Z',
        newStatus: RequestStatus.NEW,
      },
      {
        type: RequestEventType.TRIAGED,
        occurredAt: '2026-12-22T06:05:00.000Z',
        previousStatus: RequestStatus.NEW,
        newStatus: RequestStatus.TRIAGED,
      },
      {
        type: RequestEventType.ASSIGNED,
        occurredAt: '2026-12-22T06:10:00.000Z',
        previousStatus: RequestStatus.TRIAGED,
        newStatus: RequestStatus.ASSIGNED,
        changes: { technicianId: technician2.id },
      },
      {
        type: RequestEventType.PROGRESS,
        occurredAt: '2026-12-22T08:00:00.000Z',
        note: 'Replacement part installed.',
      },
      {
        type: RequestEventType.RESOLVED,
        occurredAt: '2026-12-22T09:30:00.000Z',
        previousStatus: RequestStatus.ASSIGNED,
        newStatus: RequestStatus.RESOLVED,
        note: 'Valve replaced and tested.',
      },
    ],
  });
  await ensureRequest({
    reference: 'SR-000005',
    clientRequestId: '00000000-0000-4000-8000-000000000005',
    customerId: birch.id,
    locationId: b1.id,
    ...common,
    assignedTechnicianId: technician1.id,
    category: 'Maintenance',
    title: 'Branch inspection',
    description: 'Complete the planned branch inspection.',
    priority: Priority.NORMAL,
    status: RequestStatus.CLOSED,
    createdAt: '2026-12-21T06:00:00.000Z',
    dueAt: '2026-12-22T06:00:00.000Z',
    resolvedAt: '2026-12-21T15:00:00.000Z',
    resolutionNotes: 'Inspection completed with no outstanding faults.',
    closedAt: '2026-12-21T16:00:00.000Z',
    events: [
      {
        type: RequestEventType.CREATED,
        occurredAt: '2026-12-21T06:00:00.000Z',
        newStatus: RequestStatus.NEW,
      },
      {
        type: RequestEventType.TRIAGED,
        occurredAt: '2026-12-21T06:05:00.000Z',
        previousStatus: RequestStatus.NEW,
        newStatus: RequestStatus.TRIAGED,
      },
      {
        type: RequestEventType.ASSIGNED,
        occurredAt: '2026-12-21T06:10:00.000Z',
        previousStatus: RequestStatus.TRIAGED,
        newStatus: RequestStatus.ASSIGNED,
        changes: { technicianId: technician1.id },
      },
      {
        type: RequestEventType.RESOLVED,
        occurredAt: '2026-12-21T15:00:00.000Z',
        previousStatus: RequestStatus.ASSIGNED,
        newStatus: RequestStatus.RESOLVED,
        note: 'Inspection completed with no outstanding faults.',
      },
      {
        type: RequestEventType.CLOSED,
        occurredAt: '2026-12-21T16:00:00.000Z',
        previousStatus: RequestStatus.RESOLVED,
        newStatus: RequestStatus.CLOSED,
      },
    ],
  });
  await prisma.$executeRawUnsafe(
    'SELECT setval(\'customer_reference_seq\', COALESCE((SELECT MAX(SUBSTRING("reference" FROM 4)::bigint) FROM customers), 1), true)',
  );
  await prisma.$executeRawUnsafe(
    'SELECT setval(\'request_reference_seq\', COALESCE((SELECT MAX(SUBSTRING("reference" FROM 4)::bigint) FROM service_requests), 1), true)',
  );
  console.log(
    `Seed ready at ${baseline.toISOString()}: 5 users, 3 customers, 4 locations, 5 requests.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
