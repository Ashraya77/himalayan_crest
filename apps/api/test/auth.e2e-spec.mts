import type { INestApplication } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'dotenv';
import request from 'supertest';

describe('Authentication HTTP API', () => {
  let app: INestApplication;
  let httpServer: Parameters<typeof request>[0];

  beforeAll(async () => {
    const testDatabaseUrl = process.env.AUTH_TEST_DATABASE_URL;
    if (!testDatabaseUrl || !URL.canParse(testDatabaseUrl)) {
      throw new Error(
        'Set AUTH_TEST_DATABASE_URL to a dedicated MariaDB database ending in _test.',
      );
    }

    const parsedTestUrl = new URL(testDatabaseUrl);
    const databaseName = parsedTestUrl.pathname.slice(1);
    if (
      parsedTestUrl.protocol !== 'mysql:' ||
      !databaseName.endsWith('_test')
    ) {
      throw new Error(
        'AUTH_TEST_DATABASE_URL must target a dedicated database ending in _test.',
      );
    }

    const envFilePath = resolve(process.cwd(), '.env');
    let envFile: Record<string, string> = {};
    try {
      envFile = parse(readFileSync(envFilePath));
    } catch {
      // The test database URL is still validated against the process environment.
    }
    const configuredDatabaseUrl =
      process.env.DATABASE_URL ?? envFile.DATABASE_URL;
    if (
      configuredDatabaseUrl &&
      (configuredDatabaseUrl === testDatabaseUrl ||
        new URL(configuredDatabaseUrl).pathname === parsedTestUrl.pathname)
    ) {
      throw new Error(
        'AUTH_TEST_DATABASE_URL must be isolated from DATABASE_URL.',
      );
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

  it('serves liveness without opening a network port', async () => {
    await request(httpServer)
      .get('/api/v1/health/live')
      .expect(200)
      .expect({ status: 'ok' });
  });

  it('rejects protected session and role endpoints without a session', async () => {
    await request(httpServer).get('/api/v1/users/me').expect(401);
    await request(httpServer).get('/api/v1/users/access/admin').expect(401);
  });

  it('does not allow public account registration', async () => {
    await request(httpServer)
      .post('/api/v1/auth/sign-up/email')
      .set('Origin', 'http://localhost:3001')
      .send({
        email: 'public-registration@example.test',
        name: 'Public Registration',
        password: 'valid-password-long-enough',
      })
      .expect(403);
  });

  it('requires credentials for email sign in', async () => {
    await request(httpServer)
      .post('/api/v1/auth/sign-in/email')
      .set('Origin', 'http://localhost:3001')
      .send({ email: 'missing-password@example.test' })
      .expect(400);
  });
});
