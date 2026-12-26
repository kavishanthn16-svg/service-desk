import { INestApplication } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/main';

const password = process.env.DEMO_SEED_PASSWORD;
if (!password) throw new Error('DEMO_SEED_PASSWORD must be set for security tests');

type Agent = ReturnType<typeof request.agent>;
type Session = { agent: Agent; csrf: string; cookies: string[] };

describe('Stage 14 security and concurrency audit', () => {
  let app: INestApplication;
  const prisma = new PrismaClient({
    datasources: { db: { url: process.env.DATABASE_URL ?? process.env.TEST_DATABASE_URL } },
  });
  const createdRequestIds: string[] = [];

  beforeAll(async () => {
    await prisma.$connect();
    app = await createApp();
    await app.init();
  });

  afterAll(async () => {
    if (createdRequestIds.length) {
      await prisma.requestEvent.deleteMany({ where: { requestId: { in: createdRequestIds } } });
      await prisma.serviceRequest.deleteMany({ where: { id: { in: createdRequestIds } } });
    }
    await app.close();
    await prisma.$disconnect();
  });

  async function signedIn(email = 'intake@example.com'): Promise<Session> {
    const agent = request.agent(app.getHttpServer());
    const csrf = await agent.get('/auth/csrf').expect(200);
    const login = await agent
      .post('/auth/login')
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .send({ email, password })
      .expect(200);
    const cookies = login.headers['set-cookie'];
    return {
      agent,
      csrf: csrf.body.csrfToken as string,
      cookies: Array.isArray(cookies) ? cookies : cookies ? [cookies] : [],
    };
  }

  async function preparedRequest() {
    const intake = await signedIn();
    const customers = await intake.agent.get('/customers').expect(200);
    const customer = customers.body.items.find(
      (item: { status: string }) => item.status === 'ACTIVE',
    );
    const locations = await intake.agent.get(`/customers/${customer.id}/locations`).expect(200);
    const created = await intake.agent
      .post('/requests')
      .set('X-CSRF-Token', intake.csrf)
      .send({
        customerId: customer.id,
        locationId: locations.body[0].id,
        category: 'Security audit',
        title: 'Concurrent mutation fixture',
        description: 'Temporary isolated fixture for the security audit.',
        priority: 'NORMAL',
        clientRequestId: randomUUID(),
      })
      .expect(201);
    createdRequestIds.push(created.body.id as string);
    const triaged = await intake.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', intake.csrf)
      .send({ action: 'TRIAGE', version: created.body.version })
      .expect(200);
    return { id: created.body.id as string, version: triaged.body.version as number };
  }

  it('requires CSRF and rejects an untrusted origin for cookie-authenticated mutation', async () => {
    const session = await signedIn();
    await session.agent.post('/auth/logout').expect(403);
    await session.agent
      .post('/auth/logout')
      .set('X-CSRF-Token', session.csrf)
      .set('Origin', 'https://evil.example')
      .expect(403);
    expect(session.cookies.join(';')).toContain('servicedesk_session=');
    expect(session.cookies.join(';')).toContain('HttpOnly');
  });

  it('enforces the role matrix without leaking protected data', async () => {
    const technician = await signedIn('technician1@example.com');
    await technician.agent.get('/customers').expect(403);
    const requests = await technician.agent.get('/requests').expect(200);
    expect(requests.body.items).toBeDefined();
    const coordinator = await signedIn('coordinator@example.com');
    await coordinator.agent.get('/customers').expect(200);
    const eligible = await coordinator.agent.get('/requests/technicians').expect(200);
    expect(eligible.body.every((user: { passwordHash?: string }) => !user.passwordHash)).toBe(true);
  });

  it('revokes a session and rejects inactive accounts with generic credentials errors', async () => {
    const session = await signedIn();
    await session.agent.post('/auth/logout').set('X-CSRF-Token', session.csrf).expect(200);
    await session.agent.get('/auth/me').expect(401);
    const inactive = request.agent(app.getHttpServer());
    const csrf = await inactive.get('/auth/csrf').expect(200);
    const response = await inactive
      .post('/auth/login')
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .send({ email: 'inactive@example.com', password });
    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Invalid credentials');
  });

  it('allows exactly one concurrent lifecycle mutation for a shared request version', async () => {
    const prepared = await preparedRequest();
    const first = await signedIn('coordinator@example.com');
    const second = await signedIn('coordinator@example.com');
    const technicians = await first.agent.get('/requests/technicians').expect(200);
    const responses = await Promise.all([
      first.agent.patch(`/requests/${prepared.id}/status`).set('X-CSRF-Token', first.csrf).send({
        action: 'ASSIGN',
        technicianId: technicians.body[0].id,
        version: prepared.version,
      }),
      second.agent.patch(`/requests/${prepared.id}/status`).set('X-CSRF-Token', second.csrf).send({
        action: 'ASSIGN',
        technicianId: technicians.body[1].id,
        version: prepared.version,
      }),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    const details = await first.agent.get(`/requests/${prepared.id}`).expect(200);
    expect(details.body.version).toBe(prepared.version + 1);
    expect(
      details.body.events.filter((event: { type: string }) => event.type === 'ASSIGNED'),
    ).toHaveLength(1);
  });
});
