import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/main';

const password = process.env.DEMO_SEED_PASSWORD;
if (!password) throw new Error('DEMO_SEED_PASSWORD must be set for customer integration tests');
describe('Customer management API', () => {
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
  function customerInput(suffix = randomUUID().slice(0, 8)) {
    const phoneSuffix = String(Math.floor(Math.random() * 100000)).padStart(5, '0');
    return {
      name: `Customer ${suffix}`,
      contactName: 'Primary Contact',
      email: `contact-${suffix}@example.com`,
      phone: `+9477${phoneSuffix}991`,
    };
  }

  it('rejects unauthenticated directory access', async () => {
    await request(app.getHttpServer()).get('/customers').expect(401);
  });

  it('allows intake to create a normalized customer and primary contact transactionally', async () => {
    const { agent, csrf } = await signedIn();
    const input = customerInput();
    const response = await agent
      .post('/customers')
      .set('X-CSRF-Token', csrf)
      .send({
        ...input,
        name: `  ${input.name}  `,
        email: ` ${input.email.toUpperCase()} `,
        phone: `+94 ${input.phone.slice(3)}`,
      })
      .expect(201);
    expect(response.body.reference).toMatch(/^CU-\d{6}$/);
    const details = await agent.get(`/customers/${response.body.id}`).expect(200);
    expect(details.body.name).toBe(input.name);
    expect(details.body.contacts[0]).toMatchObject({
      emailNormalized: input.email,
      phoneNormalized: input.phone,
    });
  });

  it('rejects invalid email, ambiguous phone and unexpected properties', async () => {
    const { agent, csrf } = await signedIn();
    await agent
      .post('/customers')
      .set('X-CSRF-Token', csrf)
      .send({ ...customerInput(), email: 'invalid', extra: true })
      .expect(400);
    await agent
      .post('/customers')
      .set('X-CSRF-Token', csrf)
      .send({ ...customerInput(), phone: '0770000991' })
      .expect(400);
  });

  it('returns a duplicate conflict and requires matching explicit confirmation', async () => {
    const { agent, csrf } = await signedIn();
    const input = customerInput();
    await agent.post('/customers').set('X-CSRF-Token', csrf).send(input).expect(201);
    const duplicate = await agent
      .post('/customers')
      .set('X-CSRF-Token', csrf)
      .send({ ...input, name: `${input.name} second` })
      .expect(409);
    expect(duplicate.body).toMatchObject({ code: 'POSSIBLE_DUPLICATE' });
    expect(duplicate.body.matches[0].matchedFields).toEqual(
      expect.arrayContaining(['email', 'phone']),
    );
    await agent
      .post('/customers')
      .set('X-CSRF-Token', csrf)
      .send({
        ...input,
        name: `${input.name} shared`,
        confirmSharedContact: true,
        reviewedContactFingerprint: duplicate.body.fingerprint,
      })
      .expect(201);
  });

  it('supports deterministic search, pagination, status filtering and deactivation', async () => {
    const { agent, csrf } = await signedIn();
    const input = customerInput();
    const created = await agent
      .post('/customers')
      .set('X-CSRF-Token', csrf)
      .send(input)
      .expect(201);
    const listed = await agent
      .get(`/customers?search=${encodeURIComponent(created.body.reference)}&page=1&pageSize=1`)
      .expect(200);
    expect(listed.body.items).toHaveLength(1);
    expect(listed.body.totalPages).toBe(1);
    await agent
      .patch(`/customers/${created.body.id}/status`)
      .set('X-CSRF-Token', csrf)
      .send({ status: 'INACTIVE' })
      .expect(200);
    const inactive = await agent.get('/customers?status=INACTIVE&pageSize=100').expect(200);
    expect(inactive.body.items.some((item: { id: string }) => item.id === created.body.id)).toBe(
      true,
    );
  });

  it('allows directory reads for coordinators but rejects customer mutations', async () => {
    const { agent, csrf } = await signedIn('coordinator@example.com');
    await agent.get('/customers').expect(200);
    await agent.post('/customers').set('X-CSRF-Token', csrf).send(customerInput()).expect(403);
  });
});
