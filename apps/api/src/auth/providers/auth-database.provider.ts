import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../../generated/prisma/client.js';

export function createDatabase(databaseUrl = process.env.DATABASE_URL) {
  if (!databaseUrl || !URL.canParse(databaseUrl)) {
    throw new Error('DATABASE_URL must be a mysql:// URL for MariaDB.');
  }
  const url = new URL(databaseUrl);
  if (url.protocol !== 'mysql:' || !url.hostname || url.pathname.length < 2) {
    throw new Error('DATABASE_URL must specify a MariaDB host and database.');
  }

  return new PrismaClient({ adapter: new PrismaMariaDb(databaseUrl) });
}

export const AUTH_DATABASE = Symbol('DATABASE');

@Injectable()
export class AuthLifecycle implements OnApplicationShutdown {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  async onApplicationShutdown() {
    await this.db.$disconnect();
  }
}
