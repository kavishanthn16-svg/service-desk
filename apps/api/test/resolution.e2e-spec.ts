import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/main';

const password = process.env.DEMO_SEED_PASSWORD;
if (!password) throw new Error('DEMO_SEED_PASSWORD must be set for resolution integration tests');

describe('Request resolution API', () => {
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
  async function assigned() {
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
        category: 'Resolution',
        title: 'Resolution test request',
        description: 'Request created for resolution verification.',
        priority: 'URGENT',
        clientRequestId: randomUUID(),
      })
      .expect(201);
    const triaged = await intake.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', intake.csrf)
      .send({ action: 'TRIAGE', version: created.body.version })
      .expect(200);
    const coordinator = await signedIn('coordinator@example.com');
    const technicians = await coordinator.agent.get('/requests/technicians').expect(200);
    const assignedRequest = await coordinator.agent
      .patch(`/requests/${created.body.id}/status`)
      .set('X-CSRF-Token', coordinator.csrf)
      .send({
        action: 'ASSIGN',
        technicianId: technicians.body[0].id,
        version: triaged.body.version,
      })
      .expect(200);
    return {
      id: created.body.id as string,
      version: assignedRequest.body.version as number,
      technicianEmail: technicians.body[0].email as string,
      coordinator,
    };
  }

  it('records multiple progress updates only from the assigned technician', async () => {
    const prepared = await assigned();
    const technician = await signedIn(prepared.technicianEmail);
    const first = await technician.agent
      .patch(`/requests/${prepared.id}/status`)
      .set('X-CSRF-Token', technician.csrf)
      .send({ action: 'PROGRESS', note: 'Inspected the equipment.', version: prepared.version })
      .expect(200);
    const second = await technician.agent
      .patch(`/requests/${prepared.id}/status`)
      .set('X-CSRF-Token', technician.csrf)
      .send({
        action: 'PROGRESS',
        note: 'Identified the failed component.',
        version: first.body.version,
      })
      .expect(200);
    expect(second.body.status).toBe('ASSIGNED');
    expect(
      second.body.events
        .filter((event: { type: string }) => event.type === 'PROGRESS')
        .map((event: { note: string }) => event.note),
    ).toEqual(['Inspected the equipment.', 'Identified the failed component.']);
  });

  it('rejects blank progress and missing resolution notes', async () => {
    const prepared = await assigned();
    const technician = await signedIn(prepared.technicianEmail);
    await technician.agent
      .patch(`/requests/${prepared.id}/status`)
      .set('X-CSRF-Token', technician.csrf)
      .send({ action: 'PROGRESS', note: '   ', version: prepared.version })
      .expect(409);
    await technician.agent
      .patch(`/requests/${prepared.id}/status`)
      .set('X-CSRF-Token', technician.csrf)
      .send({ action: 'RESOLVE', version: prepared.version })
      .expect(409);
  });

  it('resolves from the injected server clock and coordinator closes the request', async () => {
    const prepared = await assigned();
    const technician = await signedIn(prepared.technicianEmail);
    const resolved = await technician.agent
      .patch(`/requests/${prepared.id}/status`)
      .set('X-CSRF-Token', technician.csrf)
      .send({
        action: 'RESOLVE',
        resolutionNotes: 'Replaced the component and tested the service.',
        version: prepared.version,
      })
      .expect(200);
    expect(resolved.body.status).toBe('RESOLVED');
    expect(resolved.body.resolutionNotes).toBe('Replaced the component and tested the service.');
    expect(resolved.body.resolvedAt).toBeTruthy();
    await technician.agent
      .patch(`/requests/${prepared.id}/status`)
      .set('X-CSRF-Token', technician.csrf)
      .send({ action: 'CLOSE', version: resolved.body.version })
      .expect(403);
    const closed = await prepared.coordinator.agent
      .patch(`/requests/${prepared.id}/status`)
      .set('X-CSRF-Token', prepared.coordinator.csrf)
      .send({ action: 'CLOSE', version: resolved.body.version })
      .expect(200);
    expect(closed.body.status).toBe('CLOSED');
    expect(closed.body.closedAt).toBeTruthy();
    expect(closed.body.resolutionNotes).toBe(resolved.body.resolutionNotes);
  });

  it('does not allow a coordinator to resolve or close an assigned request', async () => {
    const prepared = await assigned();
    await prepared.coordinator.agent
      .patch(`/requests/${prepared.id}/status`)
      .set('X-CSRF-Token', prepared.coordinator.csrf)
      .send({
        action: 'RESOLVE',
        resolutionNotes: 'Not a technician operation.',
        version: prepared.version,
      })
      .expect(403);
    await prepared.coordinator.agent
      .patch(`/requests/${prepared.id}/status`)
      .set('X-CSRF-Token', prepared.coordinator.csrf)
      .send({ action: 'CLOSE', version: prepared.version })
      .expect(409);
  });
});
