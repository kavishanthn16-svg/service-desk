import { randomUUID } from 'node:crypto';
import { Prisma, PrismaClient, Priority, RequestStatus } from '@prisma/client';

const databaseUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });

describe('database foundation', () => {
  const buildRequestData = async (
    overrides: Partial<Prisma.ServiceRequestUncheckedCreateInput> = {},
  ): Promise<Prisma.ServiceRequestUncheckedCreateInput> => {
    const customer = await prisma.customer.findUniqueOrThrow({ where: { reference: 'CU-000001' } });
    const location = await prisma.serviceLocation.findFirstOrThrow({
      where: { customerId: customer.id },
    });
    const intake = await prisma.user.findUniqueOrThrow({ where: { email: 'intake@example.com' } });
    return {
      clientRequestId: randomUUID(),
      payloadFingerprint: 'z'.repeat(64),
      customerId: customer.id,
      locationId: location.id,
      createdById: intake.id,
      category: 'Repair',
      title: 'Integrity probe',
      description: 'Database constraint verification',
      priority: Priority.NORMAL,
      dueAt: new Date('2026-12-25T12:00:00Z'),
      ...overrides,
    };
  };

  beforeAll(async () => {
    if (!databaseUrl)
      throw new Error('TEST_DATABASE_URL or DATABASE_URL is required for database tests');
    await prisma.$connect();
  });

  afterAll(async () => prisma.$disconnect());

  it('connects and exposes the migrated tables', async () => {
    const result = await prisma.$queryRaw<
      Array<{ count: bigint }>
    >`SELECT COUNT(*)::bigint AS count FROM information_schema.tables WHERE table_schema = 'public'`;
    expect(Number(result[0].count)).toBeGreaterThanOrEqual(6);
  });

  it('contains repeatable fictional fixtures with correct counts and SLA dates', async () => {
    expect(await prisma.user.count()).toBe(5);
    expect(await prisma.customer.count()).toBe(3);
    expect(await prisma.serviceLocation.count()).toBe(4);
    expect(await prisma.serviceRequest.count()).toBe(5);
    const urgent = await prisma.serviceRequest.findUniqueOrThrow({
      where: { reference: 'SR-000001' },
    });
    const normal = await prisma.serviceRequest.findUniqueOrThrow({
      where: { reference: 'SR-000002' },
    });
    const low = await prisma.serviceRequest.findUniqueOrThrow({
      where: { reference: 'SR-000003' },
    });
    expect(urgent.priority).toBe(Priority.URGENT);
    expect(normal.dueAt.toISOString()).toBe('2026-12-23T12:00:00.000Z');
    expect(low.status).toBe(RequestStatus.ASSIGNED);
  });

  it('returns request events in deterministic chronological order', async () => {
    const request = await prisma.serviceRequest.findUniqueOrThrow({
      where: { reference: 'SR-000005' },
    });
    const events = await prisma.requestEvent.findMany({
      where: { requestId: request.id },
      orderBy: [{ occurredAt: 'asc' }, { sequence: 'asc' }],
    });
    expect(events.length).toBeGreaterThanOrEqual(5);
    expect(events[0].occurredAt.getTime()).toBeLessThanOrEqual(events.at(-1)!.occurredAt.getTime());
  });

  it('rejects a foreign customer/location association and invalid lifecycle rows', async () => {
    const aster = await prisma.customer.findUniqueOrThrow({ where: { reference: 'CU-000001' } });
    const birch = await prisma.customer.findUniqueOrThrow({ where: { reference: 'CU-000002' } });
    const foreignLocation = await prisma.serviceLocation.findFirstOrThrow({
      where: { customerId: birch.id },
    });
    const intake = await prisma.user.findUniqueOrThrow({ where: { email: 'intake@example.com' } });
    await expect(
      prisma.serviceRequest.create({
        data: {
          clientRequestId: '00000000-0000-4000-8000-000000000099',
          payloadFingerprint: 'x'.repeat(64),
          customerId: aster.id,
          locationId: foreignLocation.id,
          createdById: intake.id,
          category: 'Repair',
          title: 'Foreign',
          description: 'Foreign location',
          priority: Priority.NORMAL,
          dueAt: new Date('2026-12-24T12:00:00Z'),
        },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.serviceRequest.create({
        data: {
          clientRequestId: '00000000-0000-4000-8000-000000000098',
          payloadFingerprint: 'y'.repeat(64),
          customerId: aster.id,
          locationId: (
            await prisma.serviceLocation.findFirstOrThrow({ where: { customerId: aster.id } })
          ).id,
          createdById: intake.id,
          category: ' ',
          title: 'Invalid',
          description: 'Invalid',
          priority: Priority.NORMAL,
          dueAt: new Date('2026-12-24T12:00:00Z'),
        },
      }),
    ).rejects.toThrow();
  });

  it('supports duplicate contact values while rejecting a second primary contact', async () => {
    const customer = await prisma.customer.findUniqueOrThrow({ where: { reference: 'CU-000001' } });
    const duplicateContact = await prisma.contact.create({
      data: {
        customerId: customer.id,
        name: 'Shared Contact',
        emailNormalized: 'aster@example.com',
        phoneNormalized: '+94770000001',
        type: 'LOCATION',
      },
    });
    try {
      await expect(
        prisma.contact.create({
          data: {
            customerId: customer.id,
            name: 'Second Primary',
            emailNormalized: 'second@example.com',
            phoneNormalized: '+94770000999',
            type: 'PRIMARY',
          },
        }),
      ).rejects.toThrow();
    } finally {
      await prisma.contact.delete({ where: { id: duplicateContact.id } });
    }
  });

  it('generates distinct customer references for concurrent inserts', async () => {
    const customers = await Promise.all([
      prisma.customer.create({ data: { name: 'Concurrency Probe A' } }),
      prisma.customer.create({ data: { name: 'Concurrency Probe B' } }),
    ]);
    try {
      expect(new Set(customers.map((customer) => customer.reference)).size).toBe(2);
    } finally {
      await prisma.customer.deleteMany({
        where: { id: { in: customers.map((customer) => customer.id) } },
      });
    }
  });

  it('allows multiple locations for one customer', async () => {
    const locationCount = await prisma.serviceLocation.count({
      where: { customer: { reference: 'CU-000001' } },
    });
    expect(locationCount).toBeGreaterThan(1);
  });

  it('rejects a location whose contact belongs to another customer', async () => {
    const aster = await prisma.customer.findUniqueOrThrow({ where: { reference: 'CU-000001' } });
    const birchContact = await prisma.contact.findFirstOrThrow({
      where: { customer: { reference: 'CU-000002' } },
    });
    await expect(
      prisma.serviceLocation.create({
        data: {
          customerId: aster.id,
          contactId: birchContact.id,
          label: 'Invalid ownership probe',
          address: 'Invalid ownership address',
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects duplicate client request IDs', async () => {
    const existing = await prisma.serviceRequest.findUniqueOrThrow({
      where: { reference: 'SR-000001' },
    });
    await expect(
      prisma.serviceRequest.create({
        data: await buildRequestData({ clientRequestId: existing.clientRequestId }),
      }),
    ).rejects.toThrow();
  });

  it('rejects due timestamps before request creation', async () => {
    await expect(
      prisma.serviceRequest.create({
        data: await buildRequestData({
          createdAt: new Date('2026-12-25T12:00:00Z'),
          dueAt: new Date('2026-12-25T11:59:59Z'),
        }),
      }),
    ).rejects.toThrow();
  });

  it('requires an assigned technician for assigned requests', async () => {
    await expect(
      prisma.serviceRequest.create({
        data: await buildRequestData({ status: RequestStatus.ASSIGNED }),
      }),
    ).rejects.toThrow();
  });

  it('requires resolution notes for resolved requests', async () => {
    const technician = await prisma.user.findUniqueOrThrow({
      where: { email: 'technician1@example.com' },
    });
    await expect(
      prisma.serviceRequest.create({
        data: await buildRequestData({
          status: RequestStatus.RESOLVED,
          assignedTechnicianId: technician.id,
          resolvedAt: new Date('2026-12-24T12:00:00Z'),
        }),
      }),
    ).rejects.toThrow();
  });

  it('requires valid resolution data for closed requests', async () => {
    const technician = await prisma.user.findUniqueOrThrow({
      where: { email: 'technician1@example.com' },
    });
    await expect(
      prisma.serviceRequest.create({
        data: await buildRequestData({
          status: RequestStatus.CLOSED,
          assignedTechnicianId: technician.id,
          resolvedAt: new Date('2026-12-24T12:00:00Z'),
          closedAt: new Date('2026-12-24T13:00:00Z'),
        }),
      }),
    ).rejects.toThrow();
  });

  it('keeps customers with request history from being deleted', async () => {
    const customer = await prisma.customer.findUniqueOrThrow({ where: { reference: 'CU-000001' } });
    await expect(prisma.customer.delete({ where: { id: customer.id } })).rejects.toThrow();
    await expect(prisma.customer.findUnique({ where: { id: customer.id } })).resolves.toBeTruthy();
  });

  it('stores resolution notes for resolved and closed fixtures', async () => {
    const requests = await prisma.serviceRequest.findMany({
      where: { status: { in: [RequestStatus.RESOLVED, RequestStatus.CLOSED] } },
      select: { status: true, resolutionNotes: true },
    });
    expect(requests).toHaveLength(2);
    expect(requests.every((request) => request.resolutionNotes?.trim())).toBe(true);
  });

  it('stores bcrypt hashes and normalized contact values', async () => {
    const users = await prisma.user.findMany({ select: { passwordHash: true } });
    const contacts = await prisma.contact.findMany({
      select: { emailNormalized: true, phoneNormalized: true },
    });
    expect(users.every((user) => user.passwordHash.startsWith('$2'))).toBe(true);
    expect(
      contacts.every(
        (contact) => contact.emailNormalized === contact.emailNormalized.toLowerCase(),
      ),
    ).toBe(true);
    expect(
      contacts.every((contact) => contact.phoneNormalized.trim() === contact.phoneNormalized),
    ).toBe(true);
  });

  it('rolls back a failed transaction without leaving partial data', async () => {
    const reference = 'Rollback Probe';
    await expect(
      prisma.$transaction(async (transaction) => {
        await transaction.customer.create({ data: { name: reference } });
        throw new Error('intentional rollback');
      }),
    ).rejects.toThrow('intentional rollback');
    await expect(prisma.customer.findFirst({ where: { name: reference } })).resolves.toBeNull();
  });
});
