import {
  DocumentBuilder,
  SwaggerModule,
  type OpenAPIObject,
} from '@nestjs/swagger';
import type { INestApplication, Type } from '@nestjs/common';

const json = (
  properties: Record<string, object>,
  required = Object.keys(properties),
) => ({
  required: true,
  content: {
    'application/json': { schema: { type: 'object', properties, required } },
  },
});
const str = { type: 'string' };
const password = { type: 'string', format: 'password' };
const email = { type: 'string', format: 'email' };
const responses = {
  '200': { description: 'Success' },
  '400': { description: 'Invalid input' },
  '401': { description: 'Authentication required' },
  '403': { description: 'Policy or role denied' },
  '429': { description: 'Rate limit exceeded' },
};

export function buildOpenApi(
  app: INestApplication,
  cookieName: string,
  include: Type<unknown>[],
) {
  const config = new DocumentBuilder()
    .setTitle('Himalayan Crest API')
    .setVersion('1')
    .setDescription(
      'Cookie-authenticated operations use credentials and an allowed Origin for writes. Dates are YYYY-MM-DD. Timestamps use ISO 8601. Monetary decimals are serialized as strings. See the backend README for onboarding and role rules.',
    )
    .addCookieAuth(cookieName, { type: 'apiKey' }, 'session')
    .build();
  const doc = SwaggerModule.createDocument(app, config, { include });
  authPaths(doc);
  return doc;
}

function authPaths(doc: OpenAPIObject) {
  const endpoints: {
    path: string;
    summary: string;
    fields?: Record<string, object>;
    optional?: string[];
    get?: boolean;
    anonymous?: boolean;
    created?: boolean;
  }[] = [
    {
      path: 'ok',
      summary: 'Check Better Auth availability',
      get: true,
      anonymous: true,
    },
    {
      path: 'sign-in/email',
      summary: 'Sign in and begin TOTP challenge when required',
      fields: { email, password },
      anonymous: true,
    },
    {
      path: 'get-session',
      summary: 'Read the current session',
      get: true,
      anonymous: true,
    },
    { path: 'sign-out', summary: 'Revoke cookie session' },
    {
      path: 'password/change',
      summary: 'Change password during onboarding or normal use',
      fields: { currentPassword: password, newPassword: password },
    },
    {
      path: 'update-user',
      summary: 'Update your account display name',
      fields: { name: str },
    },
    { path: 'revoke-sessions', summary: 'Revoke current account sessions' },
    {
      path: 'two-factor/enable',
      summary: 'Start TOTP enrollment using the current password',
      fields: { password },
    },
    {
      path: 'two-factor/verify-totp',
      summary: 'Verify enrollment or a sign-in TOTP challenge',
      fields: { code: str },
      anonymous: true,
    },
    {
      path: 'two-factor/verify-backup-code',
      summary: 'Verify sign-in with a recovery code',
      fields: { code: str },
      anonymous: true,
    },
    {
      path: 'two-factor/generate-backup-codes',
      summary: 'Regenerate recovery codes',
      fields: { password },
    },
    {
      path: 'two-factor/disable',
      summary: 'Disable optional TOTP for your account',
      fields: { password },
    },
    {
      path: 'managed-accounts/list',
      summary: 'List accounts within your management role',
      get: true,
    },
    {
      path: 'managed-accounts/create',
      summary: 'Provision an Admin or Guide through the account hierarchy',
      fields: {
        email,
        fullName: str,
        phone: str,
        password: { ...password, minLength: 8, maxLength: 128 },
      },
      optional: ['phone', 'password'],
      created: true,
    },
    {
      path: 'managed-accounts/update',
      summary: 'Update a managed account or change its activation status',
      fields: {
        userId: str,
        fullName: str,
        phone: str,
        isActive: { type: 'boolean' },
      },
      optional: ['fullName', 'phone', 'isActive'],
    },
    {
      path: 'managed-accounts/recover',
      summary: 'Issue a temporary password and revoke existing sessions',
      fields: { userId: str },
    },
    {
      path: 'managed-accounts/revoke-sessions',
      summary: 'Revoke a managed account’s sessions',
      fields: { userId: str },
    },
  ];
  for (const endpoint of endpoints) {
    const { path, summary, fields, optional, get, anonymous, created } =
      endpoint;
    const required = fields
      ? Object.keys(fields).filter((key) => !optional?.includes(key))
      : [];
    doc.paths['/api/v1/auth/' + path] = {
      [get ? 'get' : 'post']: {
        operationId: 'auth_' + path.replace(/\W/g, '_'),
        tags: ['Authentication'],
        summary,
        responses: created
          ? { ...responses, '201': { description: 'Account provisioned' } }
          : responses,
        security: anonymous ? [] : [{ session: [] }],
        ...(fields ? { requestBody: json(fields, required) } : {}),
      },
    };
  }
}
