import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/main';

describe('ServiceDesk API foundation', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createApp();
    await app.init();
  });
  afterAll(async () => app.close());

  it('returns a healthy service response', async () => {
    const response = await request(app.getHttpServer()).get('/health').expect(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.service).toBe('service-desk-api');
    expect(Number.isNaN(Date.parse(response.body.timestamp))).toBe(false);
    expect(response.body.timestamp).toMatch(/Z$/);
  });
  it('serves Swagger documentation', async () => {
    await request(app.getHttpServer()).get('/docs').expect(200);
  });
  it('returns a safe 404 response for unknown routes', async () => {
    const response = await request(app.getHttpServer()).get('/missing').expect(404);
    expect(response.body.code).toBe('HTTP_404');
    expect(JSON.stringify(response.body)).not.toContain('stack');
  });
});
