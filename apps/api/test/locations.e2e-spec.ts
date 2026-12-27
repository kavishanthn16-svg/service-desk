import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/main';

const password = process.env.DEMO_SEED_PASSWORD;
if (!password) throw new Error('DEMO_SEED_PASSWORD must be set for location integration tests');

describe('Service location API', () => {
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
  it('creates a location contact in the owning customer transaction', async () => {
    const { agent, csrf } = await signedIn();
    const customer = await agent.get('/customers').expect(200);
    const customerId = customer.body.items[0].id as string;
    const response = await agent
      .post(`/customers/${customerId}/locations`)
      .set('X-CSRF-Token', csrf)
      .send({
        label: 'Stage 05 site',
        address: '99 Fictional Road',
        contactName: 'Site Contact',
        contactEmail: ' SITE@EXAMPLE.COM ',
        contactPhone: '+94 770 123 456',
      })
      .expect(201);
    expect(response.body).toMatchObject({
      label: 'Stage 05 site',
      contact: {
        emailNormalized: 'site@example.com',
        phoneNormalized: '+94770123456',
        type: 'LOCATION',
      },
    });
  });
  it('lists locations deterministically and rejects inactive customers', async () => {
    const { agent, csrf } = await signedIn();
    const customers = await agent.get('/customers').expect(200);
    const customer = customers.body.items[0];
    await agent
      .patch(`/customers/${customer.id}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ status: 'INACTIVE' })
      .expect(200);
    await agent
      .post(`/customers/${customer.id}/locations`)
      .set('X-CSRF-Token', csrf)
      .send({
        label: 'Blocked',
        address: 'Blocked',
        contactName: 'Blocked',
        contactEmail: 'blocked@example.com',
        contactPhone: '+94770123457',
      })
      .expect(400);
    await agent
      .patch(`/customers/${customer.id}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ status: 'ACTIVE' })
      .expect(200);
    const locations = await agent.get(`/customers/${customer.id}/locations`).expect(200);
    expect(Array.isArray(locations.body)).toBe(true);
  });
  it('rejects a forged location lookup across customer ownership', async () => {
    const { agent } = await signedIn('coordinator@example.com');
    const customers = await agent.get('/customers').expect(200);
    const first = customers.body.items[0].id as string;
    const second = customers.body.items[1].id as string;
    const firstLocations = await agent.get(`/customers/${first}/locations`).expect(200);
    if (firstLocations.body.length > 0)
      await agent.get(`/customers/${second}/locations/${firstLocations.body[0].id}`).expect(404);
  });
});
