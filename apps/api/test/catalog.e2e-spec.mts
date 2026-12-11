import type { INestApplication } from '@nestjs/common';
import request from 'supertest';

describe('Public catalog HTTP API', () => {
  let app: INestApplication;
  let httpServer: Parameters<typeof request>[0];

  beforeAll(async () => {
    const testDatabaseUrl = process.env.AUTH_TEST_DATABASE_URL;
    if (!testDatabaseUrl) {
      throw new Error('Run the test suite through scripts/test-db.cjs.');
    }
    process.env.DATABASE_URL = testDatabaseUrl;
    process.env.BETTER_AUTH_SECRET ??=
      'jest-auth-e2e-secret-value-at-least-32-characters-long';
    process.env.BETTER_AUTH_URL ??= 'http://localhost:4000';
    process.env.BETTER_AUTH_TRUSTED_ORIGINS ??= 'http://localhost:3001';
    process.env.NODE_ENV = 'test';

    const { createApp } = await import('../src/main.js');
    app = await createApp();
    await app.init();
    httpServer = app.getHttpServer() as Parameters<typeof request>[0];
  });

  afterAll(async () => {
    await app?.close();
  });

  it('lists active destinations with a stable paging contract', async () => {
    const response = await request(httpServer)
      .get('/api/v1/destinations')
      .expect(200);
    const body = response.body as {
      destinations: Array<{
        id: string;
        name: string;
        slug: string;
        isActive?: boolean;
      }>;
      offset: number;
      limit: number;
      total: number;
    };

    expect(Array.isArray(body.destinations)).toBe(true);
    expect(body.offset).toBe(0);
    expect(body.limit).toBe(25);
    expect(typeof body.total).toBe('number');
    for (const destination of body.destinations) {
      expect(typeof destination.id).toBe('string');
      expect(typeof destination.name).toBe('string');
      expect(typeof destination.slug).toBe('string');
      expect(destination).not.toHaveProperty('isActive');
    }
  });

  it('rejects invalid destination pagination parameters', async () => {
    await request(httpServer)
      .get('/api/v1/destinations?limit=not-a-number')
      .expect(400);
  });

  it('lists only public featured packages and validates filters', async () => {
    const response = await request(httpServer)
      .get('/api/v1/packages/featured')
      .expect(200);
    const body = response.body as {
      packages: unknown[];
      offset: number;
      limit: number;
      total: number;
    };

    expect(Array.isArray(body.packages)).toBe(true);
    expect(body.offset).toBe(0);
    expect(body.limit).toBe(25);
    expect(typeof body.total).toBe('number');

    await request(httpServer)
      .get('/api/v1/packages?difficulty=IMPOSSIBLE')
      .expect(400);
  });

  it('rejects administration requests without an authenticated admin', async () => {
    await request(httpServer).get('/api/v1/admin/destinations').expect(401);
    await request(httpServer)
      .post('/api/v1/admin/packages')
      .set('Origin', 'http://localhost:3001')
      .send({})
      .expect(401);
  });
});
