process.env.DEMO_MODE = 'true';
process.env.DEMO_CLOCK_ENABLED = 'true';

import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/main';

const password = process.env.DEMO_SEED_PASSWORD;
if (!password) throw new Error('DEMO_SEED_PASSWORD must be set for demo integration tests');

describe('SLA demonstration clock API', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createApp();
    await app.init();
  });
  afterAll(async () => app.close());
  async function signedIn(email = 'coordinator@example.com') {
    const agent = request.agent(app.getHttpServer());
    const csrf = await agent.get('/auth/csrf').expect(200);
    await agent
      .post('/auth/login')
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .send({ email, password })
      .expect(200);
    return { agent, csrf: csrf.body.csrfToken as string };
  }
  it('demonstrates before, exact and after without changing the persisted deadline', async () => {
    const { agent, csrf } = await signedIn();
    const initial = await agent.get('/requests?q=SR-000001').expect(200);
    const item = initial.body.items[0];
    const originalDueAt = item.dueAt;
    await agent.get('/demo/sla/state').expect(200);
    await agent
      .post('/demo/sla/evaluate')
      .set('X-CSRF-Token', csrf)
      .send({ requestId: item.id, position: 'before' })
      .expect(201);
    expect((await agent.get('/requests?q=SR-000001')).body.items[0].slaState).toBe('upcoming');
    await agent
      .post('/demo/sla/evaluate')
      .set('X-CSRF-Token', csrf)
      .send({ requestId: item.id, position: 'at' })
      .expect(201);
    expect((await agent.get('/requests?q=SR-000001')).body.items[0].slaState).toBe('due');
    await agent
      .post('/demo/sla/evaluate')
      .set('X-CSRF-Token', csrf)
      .send({ requestId: item.id, position: 'after' })
      .expect(201);
    expect((await agent.get('/requests?q=SR-000001')).body.items[0].slaState).toBe('overdue');
    await agent
      .post('/demo/sla/evaluate')
      .set('X-CSRF-Token', csrf)
      .send({ position: 'reset' })
      .expect(201);
    const details = await agent.get(`/requests/${item.id}`).expect(200);
    expect(details.body.dueAt).toBe(originalDueAt);
  });
  it('rejects demo controls for technicians', async () => {
    const { agent } = await signedIn('technician1@example.com');
    await agent.get('/demo/sla/state').expect(403);
  });
});
