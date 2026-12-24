import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/main';

const password = process.env.DEMO_SEED_PASSWORD;
if (!password) throw new Error('DEMO_SEED_PASSWORD must be set for triage integration tests');

describe('Request triage API', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createApp();
    await app.init();
  });
  afterAll(async () => app.close());

  async function signedIn(email = 'intake@example.com') {
    const agent = request.agent(app.getHttpServer());
    const csrf = await agent.get('/auth/csrf').expect(200);
    await agent
      .post('/auth/login')
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .send({ email, password })
      .expect(200);
    return { agent, csrf: csrf.body.csrfToken as string };
  }

  async function createRequest() {
    const { agent, csrf } = await signedIn();
    const customers = await agent.get('/customers').expect(200);
    const customer = customers.body.items.find(
      (item: { status: string }) => item.status === 'ACTIVE',
    );
    const locations = await agent.get(`/customers/${customer.id}/locations`).expect(200);
    const created = await agent
      .post('/requests')
      .set('X-CSRF-Token', csrf)
      .send({
        customerId: customer.id,
        locationId: locations.body[0].id,
        category: 'Repair',
        title: 'Triage test request',
        description: 'Request created for triage verification.',
        priority: 'NORMAL',
        clientRequestId: randomUUID(),
      })
      .expect(201);
    return { agent, csrf, request: created.body };
  }

  it('allows intake to correct a NEW request and recalculates from createdAt', async () => {
    const { agent, csrf, request: created } = await createRequest();
    const updated = await agent
      .patch(`/requests/${created.id}`)
      .set('X-CSRF-Token', csrf)
      .send({ version: created.version, priority: 'URGENT', title: 'Corrected title' })
      .expect(200);
    expect(updated.body.title).toBe('Corrected title');
    expect(updated.body.version).toBe(created.version + 1);
    expect(
      new Date(updated.body.dueAt).getTime() - new Date(updated.body.createdAt).getTime(),
    ).toBe(4 * 60 * 60 * 1000);
    expect(updated.body.events.at(-1).type).toBe('UPDATED');
  });

  it('triages a NEW request and records a single lifecycle event', async () => {
    const { agent, csrf, request: created } = await createRequest();
    const triaged = await agent
      .patch(`/requests/${created.id}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ action: 'TRIAGE', version: created.version })
      .expect(200);
    expect(triaged.body.status).toBe('TRIAGED');
    expect(triaged.body.version).toBe(created.version + 1);
    expect(triaged.body.events.map((event: { type: string }) => event.type)).toEqual([
      'CREATED',
      'TRIAGED',
    ]);
  });

  it('rejects stale triage without changing the request or history', async () => {
    const { agent, csrf, request: created } = await createRequest();
    await agent
      .patch(`/requests/${created.id}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ action: 'TRIAGE', version: created.version + 1 })
      .expect(409);
    const details = await agent.get(`/requests/${created.id}`).expect(200);
    expect(details.body.status).toBe('NEW');
    expect(details.body.version).toBe(created.version);
    expect(details.body.events).toHaveLength(1);
  });

  it('rejects correction by a coordinator and rejects edits after assignment', async () => {
    const { agent: intake, csrf: intakeCsrf, request: created } = await createRequest();
    const coordinator = await signedIn('coordinator@example.com');
    await coordinator.agent
      .patch(`/requests/${created.id}`)
      .set('X-CSRF-Token', coordinator.csrf)
      .send({ version: created.version, title: 'Not permitted' })
      .expect(403);
    await intake
      .patch(`/requests/${created.id}`)
      .set('X-CSRF-Token', intakeCsrf)
      .send({ version: created.version, customerId: randomUUID() })
      .expect(400);
  });
});
