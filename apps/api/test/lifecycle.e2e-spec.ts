import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/main';

const password = process.env.DEMO_SEED_PASSWORD;
if (!password) throw new Error('DEMO_SEED_PASSWORD must be set for lifecycle integration tests');

describe('Complete request lifecycle', () => {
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

  it('executes the complete authenticated workflow with preserved history', async () => {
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
        category: 'Lifecycle',
        title: 'Complete lifecycle request',
        description: 'End to end lifecycle verification.',
        priority: 'NORMAL',
        clientRequestId: randomUUID(),
      })
      .expect(201);
    const corrected = await intake.agent
      .patch(`/requests/${created.body.id}`)
      .set('X-CSRF-Token', intake.csrf)
      .send({ version: created.body.version, priority: 'URGENT' })
      .expect(200);
    const triaged = await intake.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', intake.csrf)
      .send({ action: 'TRIAGE', version: corrected.body.version })
      .expect(200);
    const coordinator = await signedIn('coordinator@example.com');
    const technicians = await coordinator.agent.get('/requests/technicians').expect(200);
    const first = technicians.body[0];
    const second = technicians.body[1];
    const assigned = await coordinator.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', coordinator.csrf)
      .send({ action: 'ASSIGN', technicianId: first.id, version: triaged.body.version })
      .expect(200);
    const technicianA = await signedIn(first.email);
    const progressedA = await technicianA.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', technicianA.csrf)
      .send({
        action: 'PROGRESS',
        note: 'Technician A inspected the equipment.',
        version: assigned.body.version,
      })
      .expect(200);
    const reassigned = await coordinator.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', coordinator.csrf)
      .send({ action: 'REASSIGN', technicianId: second.id, version: progressedA.body.version })
      .expect(200);
    await technicianA.agent.get(`/requests/${created.body.id}`).expect(403);
    const technicianB = await signedIn(second.email);
    const progressedB = await technicianB.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', technicianB.csrf)
      .send({
        action: 'PROGRESS',
        note: 'Technician B verified the replacement.',
        version: reassigned.body.version,
      })
      .expect(200);
    await technicianB.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', technicianB.csrf)
      .send({ action: 'RESOLVE', version: progressedB.body.version })
      .expect(409);
    await coordinator.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', coordinator.csrf)
      .send({ action: 'CLOSE', version: progressedB.body.version })
      .expect(409);
    const resolved = await technicianB.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', technicianB.csrf)
      .send({
        action: 'RESOLVE',
        resolutionNotes: 'Replaced the component and tested the service.',
        version: progressedB.body.version,
      })
      .expect(200);
    await technicianB.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', technicianB.csrf)
      .send({ action: 'CLOSE', version: resolved.body.version })
      .expect(403);
    const closed = await coordinator.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', coordinator.csrf)
      .send({ action: 'CLOSE', version: resolved.body.version })
      .expect(200);
    const history = await coordinator.agent.get(`/requests/${created.body.id}/events`).expect(200);
    expect(closed.body.status).toBe('CLOSED');
    expect(history.body.map((event: { type: string }) => event.type)).toEqual([
      'CREATED',
      'UPDATED',
      'TRIAGED',
      'ASSIGNED',
      'PROGRESS',
      'REASSIGNED',
      'PROGRESS',
      'RESOLVED',
      'CLOSED',
    ]);
    expect(closed.body.createdAt).toBe(created.body.createdAt);
    expect(new Date(closed.body.dueAt).getTime() - new Date(closed.body.createdAt).getTime()).toBe(
      4 * 60 * 60 * 1000,
    );
    expect(closed.body.resolvedAt).toBeTruthy();
    expect(closed.body.closedAt).toBeTruthy();
    expect(closed.body.version).toBe(created.body.version + 8);
  });
});
