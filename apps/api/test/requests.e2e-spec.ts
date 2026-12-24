import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/main';

const password = process.env.DEMO_SEED_PASSWORD;
if (!password) throw new Error('DEMO_SEED_PASSWORD must be set for request integration tests');
describe('Request intake API', () => {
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
  async function source(agent: ReturnType<typeof request.agent>) {
    const customers = await agent.get('/customers').expect(200);
    const customer = customers.body.items.find(
      (item: { status: string }) => item.status === 'ACTIVE',
    );
    const locations = await agent.get(`/customers/${customer.id}/locations`).expect(200);
    return { customerId: customer.id as string, locationId: locations.body[0].id as string };
  }
  function payload(
    sourceData: { customerId: string; locationId: string },
    clientRequestId = randomUUID(),
  ) {
    return {
      ...sourceData,
      category: 'Repair',
      title: 'Request intake probe',
      description: 'Create a real request through the API.',
      priority: 'URGENT',
      clientRequestId,
    };
  }

  it('creates one request and one CREATED event with the exact SLA', async () => {
    const { agent, csrf } = await signedIn();
    const data = await source(agent);
    const input = payload(data);
    const created = await agent.post('/requests').set('X-CSRF-Token', csrf).send(input).expect(201);
    expect(created.body).toMatchObject({ status: 'NEW', priority: 'URGENT' });
    const details = await agent.get(`/requests/${created.body.id}`).expect(200);
    expect(details.body.events).toHaveLength(1);
    expect(details.body.events[0].type).toBe('CREATED');
    expect(
      new Date(details.body.dueAt).getTime() - new Date(details.body.createdAt).getTime(),
    ).toBe(4 * 60 * 60 * 1000);
  });
  it('returns the same request for an identical replay and conflicts on changed payload', async () => {
    const { agent, csrf } = await signedIn();
    const data = await source(agent);
    const clientRequestId = randomUUID();
    const input = payload(data, clientRequestId);
    const first = await agent.post('/requests').set('X-CSRF-Token', csrf).send(input).expect(201);
    const replay = await agent.post('/requests').set('X-CSRF-Token', csrf).send(input).expect(200);
    expect(replay.body.reference).toBe(first.body.reference);
    expect(replay.body.replayed).toBe(true);
    await agent
      .post('/requests')
      .set('X-CSRF-Token', csrf)
      .send({ ...input, title: 'Changed payload' })
      .expect(409);
  });
  it('handles simultaneous identical submissions as one persisted request', async () => {
    const { agent, csrf } = await signedIn();
    const data = await source(agent);
    const input = payload(data);
    const responses = await Promise.all([
      agent.post('/requests').set('X-CSRF-Token', csrf).send(input),
      agent.post('/requests').set('X-CSRF-Token', csrf).send(input),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 201]);
    expect(new Set(responses.map((response) => response.body.reference)).size).toBe(1);
  });
  it('does not expose unassigned requests to technicians', async () => {
    const { agent } = await signedIn('technician1@example.com');
    const list = await agent.get('/requests').expect(200);
    expect(
      list.body.items.every(
        (item: { status: string; assignedTechnicianId?: string }) => item.assignedTechnicianId,
      ),
    ).toBe(true);
  });
});
