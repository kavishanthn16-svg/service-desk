import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/main';

const password = process.env.DEMO_SEED_PASSWORD;
if (!password) throw new Error('DEMO_SEED_PASSWORD must be set for queue integration tests');

describe('Service request queue API', () => {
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
    return agent;
  }

  it('returns authorized rows, metadata, all status counts and one evaluation instant', async () => {
    const agent = await signedIn();
    const response = await agent.get('/requests?q=SR-00000&page=1&pageSize=2').expect(200);
    expect(response.body.items).toHaveLength(2);
    expect(response.body.pagination).toMatchObject({
      page: 1,
      pageSize: 2,
      hasNext: true,
      hasPrevious: false,
    });
    expect(
      Object.values(response.body.counts).filter((value) => typeof value === 'number'),
    ).toHaveLength(7);
    expect(response.body.counts.total).toBeGreaterThanOrEqual(5);
    expect(response.body.evaluatedAt).toMatch(/Z$/);
    expect(response.body.items[0]).toEqual(
      expect.objectContaining({
        customer: expect.any(Object),
        location: expect.any(Object),
        slaState: expect.any(String),
        isOverdue: expect.any(Boolean),
      }),
    );
  });

  it('combines case-insensitive search, priority, status and overdue filters', async () => {
    const agent = await signedIn();
    const search = await agent.get('/requests?q=SR-000001&priority=URGENT').expect(200);
    expect(search.body.items).toHaveLength(1);
    expect(search.body.items[0].customer.name).toBe('Aster Services');
    const overdue = await agent.get('/requests?status=ASSIGNED&overdue=true').expect(200);
    expect(
      overdue.body.items.every(
        (item: { status: string; isOverdue: boolean }) =>
          item.status === 'ASSIGNED' && item.isOverdue,
      ),
    ).toBe(true);
    expect(overdue.body.counts.total).toBe(overdue.body.items.length);
  });

  it('searches reference, title and location/customer text and keeps stable pages', async () => {
    const agent = await signedIn();
    const reference = await agent.get('/requests?q=SR-000001').expect(200);
    expect(reference.body.items.map((item: { reference: string }) => item.reference)).toEqual([
      'SR-000001',
    ]);
    const title = await agent.get('/requests?q=warehouse').expect(200);
    expect(title.body.items[0].title).toBe('Warehouse service');
    const pageOne = await agent.get('/requests?q=SR-00000&page=1&pageSize=2').expect(200);
    const pageTwo = await agent.get('/requests?q=SR-00000&page=2&pageSize=2').expect(200);
    expect(pageOne.body.items.map((item: { id: string }) => item.id)).not.toEqual(
      pageTwo.body.items.map((item: { id: string }) => item.id),
    );
  });

  it('returns zero status keys under a status filter and rejects invalid query values', async () => {
    const agent = await signedIn();
    const filtered = await agent.get('/requests?status=NEW').expect(200);
    expect(filtered.body.counts).toMatchObject({
      NEW: filtered.body.counts.total,
      TRIAGED: 0,
      ASSIGNED: 0,
      RESOLVED: 0,
      CLOSED: 0,
    });
    await agent.get('/requests?page=0').expect(400);
    await agent.get('/requests?pageSize=101').expect(400);
    await agent.get('/requests?priority=INVALID').expect(400);
    await agent.get('/requests?overdue=maybe').expect(400);
  });

  it('restricts technician rows, counts and search to assigned work', async () => {
    const agent = await signedIn('technician1@example.com');
    const response = await agent.get('/requests?q=services&pageSize=100').expect(200);
    expect(
      response.body.items.every(
        (item: { assignedTechnician: { fullName: string } | null }) =>
          item.assignedTechnician?.fullName === 'Tia Technician',
      ),
    ).toBe(true);
    expect(response.body.counts.total).toBe(response.body.items.length);
    await agent
      .get('/requests?q=Centre')
      .expect(200)
      .then((result) => expect(result.body.items).toHaveLength(0));
    const coordinator = await signedIn('coordinator@example.com');
    const details = await coordinator.get('/requests?q=SR-000004').expect(200);
    await agent.get(`/requests/${details.body.items[0].id}`).expect(403);
  });

  it('rejects unauthenticated access and excludes terminal overdue work', async () => {
    await request(app.getHttpServer()).get('/requests').expect(401);
    const agent = await signedIn();
    const overdue = await agent.get('/requests?overdue=true').expect(200);
    expect(
      overdue.body.items.every((item: { status: string }) =>
        ['NEW', 'TRIAGED', 'ASSIGNED'].includes(item.status),
      ),
    ).toBe(true);
    expect(
      overdue.body.items.some(
        (item: { status: string }) => item.status === 'RESOLVED' || item.status === 'CLOSED',
      ),
    ).toBe(false);
  });
});
