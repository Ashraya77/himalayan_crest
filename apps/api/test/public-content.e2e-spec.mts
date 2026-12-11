import type { INestApplication } from '@nestjs/common';
import request from 'supertest';

describe('Public content and inquiry HTTP APIs', () => {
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

  it('returns paginated public content without requiring a session', async () => {
    const response = await request(httpServer)
      .get('/api/v1/content/blog?offset=0&limit=5')
      .expect(200);
    const body = response.body as {
      posts: unknown[];
      offset: number;
      limit: number;
      total: number;
    };

    expect(Array.isArray(body.posts)).toBe(true);
    expect(body.offset).toBe(0);
    expect(body.limit).toBe(5);
    expect(typeof body.total).toBe('number');
  });

  it('rejects invalid public content pagination', async () => {
    await request(httpServer).get('/api/v1/content/faqs?limit=0').expect(400);
  });

  it('requires a trusted origin for public inquiry submissions', async () => {
    await request(httpServer)
      .post('/api/v1/inquiries')
      .set('Origin', 'https://untrusted.example')
      .send({ email: 'visitor@example.test', message: 'Trip information' })
      .expect(403);
  });

  it('validates contact information before accepting an inquiry', async () => {
    await request(httpServer)
      .post('/api/v1/inquiries')
      .set('Origin', 'http://localhost:3001')
      .send({ message: 'Trip information' })
      .expect(400);
  });
});
