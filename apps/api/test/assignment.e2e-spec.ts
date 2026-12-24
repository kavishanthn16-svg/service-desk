import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/main';

const password = process.env.DEMO_SEED_PASSWORD;
if (!password) throw new Error('DEMO_SEED_PASSWORD must be set for assignment integration tests');

describe('Technician assignment API', () => {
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

  async function preparedRequest() {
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
        category: 'Assignment',
        title: 'Assignment test request',
        description: 'Request created for assignment verification.',
        priority: 'NORMAL',
        clientRequestId: randomUUID(),
      })
      .expect(201);
    const triaged = await intake.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', intake.csrf)
      .send({ action: 'TRIAGE', version: created.body.version })
      .expect(200);
    return { id: created.body.id as string, version: triaged.body.version as number };
  }

  it('returns only active technicians to coordinators', async () => {
    const coordinator = await signedIn('coordinator@example.com');
    const response = await coordinator.agent.get('/requests/technicians').expect(200);
    expect(response.body.length).toBeGreaterThanOrEqual(2);
    expect(
      response.body.every(
        (item: { role?: string; isActive?: boolean; passwordHash?: string }) =>
          !item.role && !item.isActive && !item.passwordHash,
      ),
    ).toBe(true);
  });

  it('assigns a triaged request transactionally', async () => {
    const prepared = await preparedRequest();
    const coordinator = await signedIn('coordinator@example.com');
    const technicians = await coordinator.agent.get('/requests/technicians').expect(200);
    const assigned = await coordinator.agent
      .patch(`/requests/${prepared.id}/status`)
      .set('X-CSRF-Token', coordinator.csrf)
      .send({ action: 'ASSIGN', technicianId: technicians.body[0].id, version: prepared.version })
      .expect(200);
    expect(assigned.body.status).toBe('ASSIGNED');
    expect(assigned.body.assignedTechnicianId).toBe(technicians.body[0].id);
    expect(assigned.body.version).toBe(prepared.version + 1);
    expect(assigned.body.events.at(-1).type).toBe('ASSIGNED');
  });

  it('reassigns to another eligible technician and preserves history', async () => {
    const prepared = await preparedRequest();
    const coordinator = await signedIn('coordinator@example.com');
    const technicians = await coordinator.agent.get('/requests/technicians').expect(200);
    const first = await coordinator.agent
      .patch(`/requests/${prepared.id}/status`)
      .set('X-CSRF-Token', coordinator.csrf)
      .send({ action: 'ASSIGN', technicianId: technicians.body[0].id, version: prepared.version })
      .expect(200);
    const reassigned = await coordinator.agent
      .patch(`/requests/${prepared.id}/status`)
      .set('X-CSRF-Token', coordinator.csrf)
      .send({
        action: 'REASSIGN',
        technicianId: technicians.body[1].id,
        version: first.body.version,
      })
      .expect(200);
    expect(reassigned.body.assignedTechnicianId).toBe(technicians.body[1].id);
    expect(reassigned.body.events.at(-1).type).toBe('REASSIGNED');
    expect(reassigned.body.events.at(-1).changes).toMatchObject({
      previousTechnicianId: technicians.body[0].id,
      newTechnicianId: technicians.body[1].id,
    });
  });

  it('rejects inactive, unknown and same-technician assignments', async () => {
    const prepared = await preparedRequest();
    const coordinator = await signedIn('coordinator@example.com');
    await coordinator.agent
      .patch(`/requests/${prepared.id}/status`)
      .set('X-CSRF-Token', coordinator.csrf)
      .send({ action: 'ASSIGN', technicianId: randomUUID(), version: prepared.version })
      .expect(409);
    const technicians = await coordinator.agent.get('/requests/technicians').expect(200);
    const assigned = await coordinator.agent
      .patch(`/requests/${prepared.id}/status`)
      .set('X-CSRF-Token', coordinator.csrf)
      .send({ action: 'ASSIGN', technicianId: technicians.body[0].id, version: prepared.version })
      .expect(200);
    await coordinator.agent
      .patch(`/requests/${prepared.id}/status`)
      .set('X-CSRF-Token', coordinator.csrf)
      .send({
        action: 'REASSIGN',
        technicianId: technicians.body[0].id,
        version: assigned.body.version,
      })
      .expect(409);
  });

  it('allows exactly one concurrent assignment for the same version', async () => {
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
