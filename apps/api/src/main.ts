import 'dotenv/config';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule } from '@nestjs/swagger';
import { isIP } from 'node:net';
import { AuditModule } from './audit/audit.module';
import { ReportsModule } from './reports/reports.module';
import { SystemModule } from './system/system.module';
import { requestIdentity, SafeHttpErrors } from './system/http-safety';
import { buildOpenApi } from './system/openapi';
import { AppModule } from './app.module';
import { AuthModule } from './auth/auth.module';
import { createAuth } from './auth/config/better-auth.config';
import { readAuthConfig, readRuntimeConfig } from './auth/config/auth.config';
import { createDatabase } from './auth/providers/auth-database.provider';
import { BookingsModule } from './bookings/bookings.module';
import { CustomersModule } from './customers/customers.module';
import { InquiriesModule } from './inquiries/inquiries.module';
import { DestinationsModule } from './destinations/destinations.module';
import { PackagesModule } from './packages/packages.module';
import { StaffModule } from './staff/staff.module';
import { TripsModule } from './trips/trips.module';
import { OperationsModule } from './operations/operations.module';
import { FinanceModule } from './finance/finance.module';
import { MediaModule } from './media/media.module';
import { ContentModule } from './content/content.module';
import { UsersModule } from './users/users.module';

export const openApiModules = [
  UsersModule,
  StaffModule,
  DestinationsModule,
  PackagesModule,
  CustomersModule,
  InquiriesModule,
  BookingsModule,
  TripsModule,
  FinanceModule,
  OperationsModule,
  MediaModule,
  ContentModule,
  AuditModule,
  ReportsModule,
  SystemModule,
];

export async function createApp() {
  const config = readAuthConfig();
  const db = createDatabase();
  const auth = createAuth(db, config);

  @Module({
    imports: [
      AppModule,
      AuthModule.register(auth, db),
      UsersModule,
      StaffModule,
      DestinationsModule,
      PackagesModule,
      CustomersModule,
      InquiriesModule,
      BookingsModule,
      TripsModule,
      FinanceModule,
      OperationsModule,
      MediaModule,
      ContentModule,
      AuditModule,
      ReportsModule,
      SystemModule,
    ],
  })
  class ApiModule {}

  try {
    const authContext = await auth.$context;
    const app = await NestFactory.create<NestExpressApplication>(ApiModule, {
      bodyParser: false,
    });
    const proxyAddresses = (process.env.TRUSTED_PROXY_IPS ?? '')
      .split(',')
      .map((ip) => ip.trim())
      .filter(Boolean);
    if (proxyAddresses.some((ip) => !isIP(ip)))
      throw new Error(
        'TRUSTED_PROXY_IPS must contain only literal IP addresses.',
      );
    app.set('trust proxy', proxyAddresses);
    app.use(requestIdentity);
    app.useGlobalFilters(new SafeHttpErrors());
    app.setGlobalPrefix('api/v1');
    app.enableCors({
      origin: [config.baseURL, ...config.trustedOrigins],
      credentials: true,
      exposedHeaders: ['X-Request-Id', 'Content-Disposition'],
    });
    // Bound the anonymous submission body before the general NestJS auth parser.
    app.useBodyParser('json', {
      limit: '8kb',
      inflate: false,
      type: (request) =>
        request.method === 'POST' &&
        /^\/api\/v1\/inquiries\/?$/i.test(request.url?.split('?')[0] ?? '') &&
        /^application\/json(?:\s*;|$)/i.test(
          request.headers['content-type'] ?? '',
        ),
    });
    if (!config.production) {
      SwaggerModule.setup('api/docs', app, () =>
        buildOpenApi(
          app,
          authContext.authCookies.sessionToken.name,
          openApiModules,
        ),
      );
    }
    return app;
  } catch (error) {
    await db.$disconnect();
    throw error;
  }
}

async function bootstrap() {
  const { port } = readRuntimeConfig();
  const app = await createApp();
  app.enableShutdownHooks();
  const host = process.env.HOST?.trim();
  if (host) await app.listen(port, host);
  else await app.listen(port);
}

if (require.main === module) {
  void bootstrap().catch((error: unknown) => {
    process.stderr.write(
      `API startup failed (${error instanceof Error ? error.name : 'unknown error'}). Check the runtime configuration.\n`,
    );
    process.exitCode = 1;
  });
}
