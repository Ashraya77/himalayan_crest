import { prismaAdapter } from '@better-auth/prisma-adapter';
import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { isAPIError } from 'better-auth/api';
import { admin, twoFactor } from 'better-auth/plugins';
import type { PrismaClient } from '../../generated/prisma/client.js';
import {
  appName,
  authBasePath,
  clientIpHeader,
} from '../constants/auth.constants.js';
import { managedAccounts } from '../plugins/managed-accounts.plugin.js';
import { protectSessionTokens } from '../utils/session-adapter.js';
import type { AuthConfig } from './auth.config.js';
import { createAuthHooks } from './auth.hooks.js';
import { accessControl, roles } from './auth.permissions.js';

export function createAuth(database: PrismaClient, config: AuthConfig) {
  const { production, ...options } = config;
  const adapter = prismaAdapter(database, {
    provider: 'mysql',
    transaction: true,
  });

  return betterAuth({
    ...options,
    appName,
    basePath: authBasePath,
    database: (settings: BetterAuthOptions) =>
      protectSessionTokens(adapter(settings)),
    advanced: {
      useSecureCookies: production ?? process.env.NODE_ENV === 'production',
      disableCSRFCheck: false,
      disableOriginCheck: false,
      ipAddress: { ipAddressHeaders: [clientIpHeader] },
      database: { generateId: false },
    },
    logger: { disabled: true },
    onAPIError: {
      onError(error) {
        if (!isAPIError(error) || error.statusCode >= 500) {
          console.error('Authentication request failed.');
        }
      },
    },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    user: {
      fields: { name: 'fullName' },
      additionalFields: {
        mustChangePassword: { type: 'boolean', input: false },
      },
    },
    session: {
      freshAge: 15 * 60,
      expiresIn: 24 * 60 * 60,
      disableSessionRefresh: true,
      cookieCache: { enabled: false },
      additionalFields: {
        revokedAt: {
          type: 'date',
          required: false,
          input: false,
          returned: false,
        },
        authenticationStartedAt: {
          type: 'date',
          input: false,
          returned: false,
        },
        secondFactorVerified: {
          type: 'boolean',
          input: false,
          returned: false,
        },
      },
    },
    rateLimit: {
      enabled: true,
      storage: 'database',
      customRules: { '/password/change': { window: 10, max: 3 } },
    },
    telemetry: { enabled: false },
    ...createAuthHooks(database),
    plugins: [
      admin({
        ac: accessControl,
        roles,
        defaultRole: 'guide',
        adminRoles: ['super_admin', 'admin'],
      }),
      twoFactor({ issuer: appName, trustDeviceMaxAge: 0 }),
      managedAccounts(database),
    ],
  });
}
