import { PrismaClient, Priority, RequestStatus } from '@prisma/client';

const databaseUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });

describe('database foundation', () => {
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
    await expect(
      prisma.contact.create({
        data: {
          customerId: customer.id,
          name: 'Shared Contact',
          emailNormalized: 'aster@example.com',
          phoneNormalized: '+94770000001',
          type: 'LOCATION',
        },
      }),
    ).resolves.toBeDefined();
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
  });
});
