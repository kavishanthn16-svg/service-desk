import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient, RequestStatus } from '@prisma/client';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/main';

const password = process.env.DEMO_SEED_PASSWORD;
if (!password) throw new Error('DEMO_SEED_PASSWORD must be set for acceptance tests');
const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_URL ?? process.env.TEST_DATABASE_URL } },
});

type Session = { agent: ReturnType<typeof request.agent>; csrf: string };

describe('mandatory assessment acceptance criteria', () => {
  let app: INestApplication;

  beforeAll(async () => {
    if (!process.env.TEST_DATABASE_URL)
      throw new Error('TEST_DATABASE_URL must identify the isolated acceptance database');
    await prisma.$connect();
    process.env.DEMO_MODE = 'true';
    process.env.DEMO_CLOCK_ENABLED = 'true';
    app = await createApp();
    await app.init();
    app.get(ConfigService).set('DEMO_MODE', true);
    app.get(ConfigService).set('DEMO_CLOCK_ENABLED', true);
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    delete process.env.DEMO_MODE;
    delete process.env.DEMO_CLOCK_ENABLED;
  });

  async function signedIn(email = 'intake@example.com'): Promise<Session> {
    const agent = request.agent(app.getHttpServer());
    const csrf = await agent.get('/auth/csrf').expect(200);
    await agent
      .post('/auth/login')
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .send({ email, password })
      .expect(200);
    return { agent, csrf: csrf.body.csrfToken as string };
  }

  async function seedSource(agent: ReturnType<typeof request.agent>) {
    const customers = await agent.get('/customers?status=ACTIVE&pageSize=100').expect(200);
    const customer = customers.body.items.find(
      (item: { reference: string }) => item.reference === 'CU-000001',
    );
    const locations = await agent.get(`/customers/${customer.id}/locations`).expect(200);
    const birch = customers.body.items.find(
      (item: { reference: string }) => item.reference === 'CU-000002',
    );
    const birchLocations = await agent.get(`/customers/${birch.id}/locations`).expect(200);
    return { customer, locations: locations.body, birchLocation: birchLocations.body[0] };
  }

  function createPayload(customerId: string, locationId: string, clientRequestId = randomUUID()) {
    return {
      customerId,
      locationId,
      category: 'Acceptance',
      title: 'Mandatory acceptance request',
      description: 'A fictional isolated acceptance fixture.',
      priority: 'NORMAL',
      clientRequestId,
    };
  }

  async function removeRequests(ids: string[]) {
    if (!ids.length) return;
    await prisma.requestEvent.deleteMany({ where: { requestId: { in: ids } } });
    await prisma.serviceRequest.deleteMany({ where: { id: { in: ids } } });
  }

  it('AC01 creates independent requests for multiple locations and rejects cross-customer ownership', async () => {
    const { agent, csrf } = await signedIn();
    const source = await seedSource(agent);
    const a1 = source.locations.find((item: { label: string }) => item.label === 'A1');
    const a2 = source.locations.find((item: { label: string }) => item.label === 'A2');
    const first = await agent
      .post('/requests')
      .set('X-CSRF-Token', csrf)
      .send(createPayload(source.customer.id, a1.id))
      .expect(201);
    const second = await agent
      .post('/requests')
      .set('X-CSRF-Token', csrf)
      .send(createPayload(source.customer.id, a2.id))
      .expect(201);
    const before = await prisma.serviceRequest.count();
    await agent
      .post('/requests')
      .set('X-CSRF-Token', csrf)
      .send(createPayload(source.customer.id, source.birchLocation.id))
      .expect(409);
    expect(await prisma.serviceRequest.count()).toBe(before);
    const details = await agent.get(`/requests/${first.body.id}`).expect(200);
    const secondDetails = await agent.get(`/requests/${second.body.id}`).expect(200);
    expect(details.body.location.id).toBe(a1.id);
    expect(secondDetails.body.location.id).toBe(a2.id);
    expect(
      await prisma.requestEvent.count({
        where: { requestId: { in: [first.body.id, second.body.id] } },
      }),
    ).toBe(2);
    await removeRequests([first.body.id, second.body.id]);
  });

  it('AC02 enforces resolution and closure roles, notes, version and history', async () => {
    const coordinator = await signedIn('coordinator@example.com');
    const intake = await signedIn();
    const source = await seedSource(intake.agent);
    const created = await intake.agent
      .post('/requests')
      .set('X-CSRF-Token', intake.csrf)
      .send(createPayload(source.customer.id, source.locations[0].id))
      .expect(201);
    const triaged = await intake.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', intake.csrf)
      .send({ action: 'TRIAGE', version: created.body.version })
      .expect(200);
    const technicians = await coordinator.agent.get('/requests/technicians').expect(200);
    const assigned = await coordinator.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', coordinator.csrf)
      .send({
        action: 'ASSIGN',
        technicianId: technicians.body[0].id,
        version: triaged.body.version,
      })
      .expect(200);
    const technicianA = await signedIn(technicians.body[0].email);
    const technicianB = await signedIn(technicians.body[1].email);
    await technicianA.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', technicianA.csrf)
      .send({ action: 'RESOLVE', version: assigned.body.version })
      .expect(409);
    await technicianA.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', technicianA.csrf)
      .send({ action: 'RESOLVE', resolutionNotes: '   ', version: assigned.body.version })
      .expect(409);
    await technicianB.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', technicianB.csrf)
      .send({ action: 'RESOLVE', resolutionNotes: 'Unauthorized', version: assigned.body.version })
      .expect(403);
    await coordinator.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', coordinator.csrf)
      .send({ action: 'CLOSE', version: assigned.body.version })
      .expect(409);
    const resolved = await technicianA.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', technicianA.csrf)
      .send({
        action: 'RESOLVE',
        resolutionNotes: 'Repaired and verified.',
        version: assigned.body.version,
      })
      .expect(200);
    await technicianA.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', technicianA.csrf)
      .send({ action: 'CLOSE', version: resolved.body.version })
      .expect(403);
    const closed = await coordinator.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', coordinator.csrf)
      .send({ action: 'CLOSE', version: resolved.body.version })
      .expect(200);
    await coordinator.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', coordinator.csrf)
      .send({ action: 'CLOSE', version: closed.body.version })
      .expect(409);
    expect(closed.body.status).toBe(RequestStatus.CLOSED);
    expect(closed.body.resolutionNotes).toBe('Repaired and verified.');
    const events = await prisma.requestEvent.findMany({
      where: { requestId: created.body.id },
      orderBy: [{ occurredAt: 'asc' }, { sequence: 'asc' }],
    });
    expect(events.map((event) => event.type)).toEqual([
      'CREATED',
      'TRIAGED',
      'ASSIGNED',
      'RESOLVED',
      'CLOSED',
    ]);
    await removeRequests([created.body.id]);
  });

  it('AC03 evaluates strict SLA boundaries and excludes terminal work from overdue counts', async () => {
    const coordinator = await signedIn('coordinator@example.com');
    const seeded = await prisma.serviceRequest.findUniqueOrThrow({
      where: { reference: 'SR-000001' },
    });
    for (const state of [
      { position: 'before', expected: 'upcoming' },
      { position: 'at', expected: 'due' },
      { position: 'after', expected: 'overdue' },
    ] as const) {
      await coordinator.agent
        .post('/demo/sla/evaluate')
        .set('X-CSRF-Token', coordinator.csrf)
        .send({ requestId: seeded.id, position: state.position })
        .expect(201);
      const details = await coordinator.agent.get(`/requests/${seeded.id}`).expect(200);
      expect(details.body.slaState).toBe(state.expected);
      expect(details.body.dueAt).toBe(seeded.dueAt.toISOString());
    }
    await coordinator.agent
      .post('/demo/sla/evaluate')
      .set('X-CSRF-Token', coordinator.csrf)
      .send({ position: 'reset' })
      .expect(201);
    const terminal = await prisma.serviceRequest.findFirstOrThrow({
      where: { status: { in: ['RESOLVED', 'CLOSED'] } },
    });
    const overdue = await coordinator.agent
      .get('/requests?overdue=true&page=1&pageSize=100')
      .expect(200);
    expect(
      overdue.body.items.every((item: { status: string }) =>
        ['NEW', 'TRIAGED', 'ASSIGNED'].includes(item.status),
      ),
    ).toBe(true);
    expect(overdue.body.items.some((item: { id: string }) => item.id === terminal.id)).toBe(false);
    await coordinator.agent
      .post('/demo/sla/evaluate')
      .set('X-CSRF-Token', coordinator.csrf)
      .send({ position: 'reset' })
      .expect(201);
  });

  it('AC04 is idempotent under replay and independent simultaneous HTTP submissions', async () => {
    const { agent, csrf } = await signedIn();
    const source = await seedSource(agent);
    const payload = createPayload(source.customer.id, source.locations[0].id);
    const first = await agent.post('/requests').set('X-CSRF-Token', csrf).send(payload).expect(201);
    const replay = await agent
      .post('/requests')
      .set('X-CSRF-Token', csrf)
      .send(payload)
      .expect(200);
    expect(replay.body.id).toBe(first.body.id);
    expect(replay.body.reference).toBe(first.body.reference);
    await agent
      .post('/requests')
      .set('X-CSRF-Token', csrf)
      .send({ ...payload, title: 'Different business data' })
      .expect(409);
    const concurrentPayload = createPayload(source.customer.id, source.locations[1].id);
    const responses = await Promise.all([
      agent.post('/requests').set('X-CSRF-Token', csrf).send(concurrentPayload),
      agent.post('/requests').set('X-CSRF-Token', csrf).send(concurrentPayload),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 201]);
    expect(new Set(responses.map((response) => response.body.reference)).size).toBe(1);
    const persisted = await prisma.serviceRequest.findMany({
      where: {
        clientRequestId: { in: [payload.clientRequestId, concurrentPayload.clientRequestId] },
      },
      include: { events: true },
    });
    expect(persisted).toHaveLength(2);
    expect(
      persisted.reduce(
        (total, item) => total + item.events.filter((event) => event.type === 'CREATED').length,
        0,
      ),
    ).toBe(2);
    await removeRequests(persisted.map((item) => item.id));
  });
});
