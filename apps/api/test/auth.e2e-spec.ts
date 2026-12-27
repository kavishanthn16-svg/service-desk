import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/main';

const password = process.env.DEMO_SEED_PASSWORD;
if (!password)
  throw new Error('DEMO_SEED_PASSWORD must be set for authentication integration tests');
const invalidPassword = 'invalid';
type Agent = ReturnType<typeof request.agent>;

describe('Authentication API', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createApp();
    await app.init();
  });
  afterAll(async () => app.close());

  async function csrf(agent: Agent) {
    const response = await agent.get('/auth/csrf').expect(200);
    return response.body.csrfToken as string;
  }
  async function signedIn(roleEmail = 'intake@example.com') {
    const agent = request.agent(app.getHttpServer());
    const token = await csrf(agent);
    const response = await agent
      .post('/auth/login')
      .set('X-CSRF-Token', token)
      .send({ email: roleEmail, password })
      .expect(200);
    return { agent, token, response };
  }

  it('rejects unauthenticated access to the current-user endpoint', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);
  });

  it('logs in with a normalized email and returns a safe user profile', async () => {
    const { response } = await signedIn();
    expect(response.body.user).toMatchObject({ email: 'intake@example.com', role: 'INTAKE' });
    expect(response.body.user.passwordHash).toBeUndefined();
    expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(response.headers['set-cookie'][0]).toContain('SameSite=Lax');
  });

  it('rejects login without a valid CSRF token', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'intake@example.com', password })
      .expect(403);
  });

  it('uses the same generic error for unknown and incorrect credentials', async () => {
    const agent = request.agent(app.getHttpServer());
    const token = await csrf(agent);
    const unknown = await agent
      .post('/auth/login')
      .set('X-CSRF-Token', token)
      .send({ email: 'nobody@example.com', password: invalidPassword })
      .expect(401);
    const incorrect = await agent
      .post('/auth/login')
      .set('X-CSRF-Token', token)
      .send({ email: 'intake@example.com', password: invalidPassword })
      .expect(401);
    expect(unknown.body.message).toBe('Invalid credentials');
    expect(incorrect.body.message).toBe(unknown.body.message);
  });

  it('rejects inactive staff accounts without revealing account state', async () => {
    const agent = request.agent(app.getHttpServer());
    const token = await csrf(agent);
    await agent
      .post('/auth/login')
      .set('X-CSRF-Token', token)
      .send({ email: 'inactive@example.com', password })
      .expect(401)
      .expect(({ body }) => expect(body.message).toBe('Invalid credentials'));
  });

  it('rejects malformed login payloads', async () => {
    const agent = request.agent(app.getHttpServer());
    const token = await csrf(agent);
    await agent
      .post('/auth/login')
      .set('X-CSRF-Token', token)
      .send({ email: 'not-an-email', password: '' })
      .expect(400);
  });

  it('restores the authenticated session through /auth/me', async () => {
    const { agent } = await signedIn('coordinator@example.com');
    const response = await agent.get('/auth/me').expect(200);
    expect(response.body.user).toMatchObject({
      email: 'coordinator@example.com',
      role: 'COORDINATOR',
    });
  });

  it('revokes the server-side session on logout', async () => {
    const { agent, token } = await signedIn();
    await agent.post('/auth/logout').set('X-CSRF-Token', token).expect(200);
    await agent.get('/auth/me').expect(401);
  });

  it('rejects an invalid request origin for cookie-authenticated mutations', async () => {
    const { agent, token } = await signedIn();
    await agent
      .post('/auth/logout')
      .set('X-CSRF-Token', token)
      .set('Origin', 'https://evil.example')
      .expect(403);
    await agent.get('/auth/me').expect(200);
  });

  it('rate limits repeated failed login attempts without locking the seeded account permanently', async () => {
    const agent = request.agent(app.getHttpServer());
    const token = await csrf(agent);
    const statuses: number[] = [];
    for (let index = 0; index < 6; index += 1) {
      const response = await agent
        .post('/auth/login')
        .set('X-CSRF-Token', token)
        .send({ email: 'rate-limit@example.com', password: invalidPassword });
      statuses.push(response.status);
    }
    expect(statuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(statuses[5]).toBe(429);
    await signedIn();
  });
});
