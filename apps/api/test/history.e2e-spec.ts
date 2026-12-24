import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/main';

const password = process.env.DEMO_SEED_PASSWORD;
if (!password) throw new Error('DEMO_SEED_PASSWORD must be set for history integration tests');

describe('Request history API', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createApp();
    await app.init();
  });
  afterAll(async () => app.close());
  async function signedIn(email: string) {
    const agent = request.agent(app.getHttpServer());
    const csrf = await agent.get('/auth/csrf').expect(200);
    await agent
      .post('/auth/login')
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .send({ email, password })
      .expect(200);
    return { agent, csrf: csrf.body.csrfToken as string };
  }
  it('returns chronological authorized events without sensitive staff fields', async () => {
    const intake = await signedIn('intake@example.com');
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
        category: 'History',
        title: 'History test request',
        description: 'Request created for history verification.',
        priority: 'NORMAL',
        clientRequestId: randomUUID(),
      })
      .expect(201);
    await intake.agent
      .patch(`/requests/${created.body.id}`)
      .set('X-CSRF-Token', intake.csrf)
      .send({ version: created.body.version, title: 'Corrected history request' })
      .expect(200);
    const history = await intake.agent.get(`/requests/${created.body.id}/events`).expect(200);
    expect(history.body.map((event: { type: string }) => event.type)).toEqual([
      'CREATED',
      'UPDATED',
    ]);
    expect(new Date(history.body[0].occurredAt).getTime()).toBeLessThanOrEqual(
      new Date(history.body[1].occurredAt).getTime(),
    );
    expect(history.body[0].actor).toEqual(
      expect.objectContaining({ fullName: expect.any(String), role: 'INTAKE' }),
    );
    expect(history.body[0].actor).not.toHaveProperty('passwordHash');
    expect(history.body[1].changes.title).toEqual({
      from: 'History test request',
      to: 'Corrected history request',
    });
  });

  it('prevents a technician without ownership from reading request history', async () => {
    const intake = await signedIn('intake@example.com');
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
        category: 'History',
        title: 'Private history request',
        description: 'Request for ownership visibility verification.',
        priority: 'LOW',
        clientRequestId: randomUUID(),
      })
      .expect(201);
    const technician = await signedIn('technician1@example.com');
    await technician.agent.get(`/requests/${created.body.id}/events`).expect(403);
  });
});
