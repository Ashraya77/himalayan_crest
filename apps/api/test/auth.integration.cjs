const assert = require('node:assert/strict');
const { createHash, randomBytes } = require('node:crypto');
const { test } = require('node:test');
const { createOTP } = require('@better-auth/utils/otp');
const { createAuth } = require('../dist/src/auth/config/better-auth.config.js');
const {
  createDatabase,
} = require('../dist/src/auth/providers/auth-database.provider.js');
const {
  bootstrapSuperAdmin,
} = require('../dist/src/auth/cli/bootstrap-super-admin.js');
const { roles } = require('../dist/src/auth/config/auth.permissions.js');
const { createApp } = require('../dist/src/main.js');

const {
  browser,
  otpFromUri,
  origin,
  webOrigin,
} = require('./auth-http-client.cjs');
const password = 'integration-only-password';
const newPassword = 'integration-recovered-password';
const secret = randomBytes(32).toString('hex');
const root = { email: 'technical@example.test', password };
const adminEmail = 'operations@example.test';
const guideEmail = 'guide@example.test';

test('MariaDB auth, onboarding, roles, MFA, revocation, and recovery through Nest HTTP', async () => {
  const url = process.env.AUTH_TEST_DATABASE_URL;
  assert.ok(
    url && new URL(url).pathname.endsWith('_test'),
    'Use a migrated disposable MariaDB database with a name ending in _test.',
  );
  process.env.DATABASE_URL = url;
  process.env.BETTER_AUTH_SECRET = secret;
  process.env.BETTER_AUTH_URL = origin;
  delete process.env.BETTER_AUTH_TRUSTED_ORIGINS;
  process.env.FRONTEND_URL = webOrigin + '/';
  process.env.NODE_ENV = 'test';

  const db = createDatabase(url);
  const app = await createApp();
  try {
    const [{ version }] = await db.$queryRaw`SELECT VERSION() AS version`;
    assert.match(version, /^10\.11\.\d+.*MariaDB/);
    const productionAuth = createAuth(db, {
      baseURL: 'https://api.example.test',
      secret,
      trustedOrigins: [],
      production: true,
    });
    const { attributes } = (await productionAuth.$context).authCookies
      .sessionToken;
    assert.equal(attributes.secure, true);
    assert.equal(attributes.httpOnly, true);
    assert.equal(attributes.sameSite, 'lax');
    assert.equal(
      await db.user.count(),
      0,
      'Use an empty migrated auth database.',
    );
    await app.listen(0, '127.0.0.1');
    const port = app.getHttpServer().address().port;
    const stranger = browser(port);
    await stranger.call('/ok');
    assert.equal(stranger.headers()['access-control-allow-origin'], webOrigin);
    await stranger.me(401);
    await stranger.access('super-admin', 401);
    await stranger.call('/managed-accounts/list', null, 401);
    await stranger.call(
      '/sign-up/email',
      { email: root.email, name: 'Public', password },
      403,
    );

    const rootInput = {
      ...root,
      fullName: 'Technical Admin',
    };
    const bootstrap = await Promise.all([
      bootstrapSuperAdmin(db, rootInput),
      bootstrapSuperAdmin(db, rootInput),
    ]);
    assert.equal(bootstrap.filter(Boolean).length, 1);
    await assert.rejects(
      bootstrapSuperAdmin(db, {
        ...rootInput,
        email: 'duplicate@example.test',
      }),
    );
    const rootId = (
      await db.user.findUniqueOrThrow({ where: { email: root.email } })
    ).id;

    await browser(port).call('/sign-in/email', root, 403, {
      origin: 'https://foreign.example',
      'sec-fetch-site': 'cross-site',
      'sec-fetch-mode': 'navigate',
    });
    const invalid = browser(port);
    const wrong = await invalid.call(
      '/sign-in/email',
      { ...root, password: newPassword },
      401,
    );
    const missing = await invalid.call(
      '/sign-in/email',
      { ...root, email: 'unknown@example.test' },
      401,
    );
    assert.deepEqual(wrong, missing);
    await invalid.call(
      '/sign-in/email',
      { ...root, password: newPassword },
      401,
    );
    await invalid.call(
      '/sign-in/email',
      { ...root, password: newPassword },
      429,
      {
        'x-himalayan-client-ip': '192.0.2.20',
      },
    );

    const technical = browser(port);
    const signIn = await technical.call('/sign-in/email', root);
    assert.equal(signIn.twoFactorRedirect, undefined);
    await technical.me();
    assert.match(
      technical.headers()['set-cookie'].join(';'),
      /HttpOnly.*SameSite=Lax/i,
    );
    const cookie = technical
      .headers()
      ['set-cookie'].find((value) =>
        value.startsWith('better-auth.session_token='),
      );
    assert.ok(cookie);
    const rawToken = decodeURIComponent(
      cookie.split(';', 1)[0].slice('better-auth.session_token='.length),
    ).split('.', 1)[0];
    const rootSession = await technical.call('/get-session');
    assert.equal((await technical.me()).role, 'super_admin');
    const saved = await db.session.findUniqueOrThrow({
      where: { id: rootSession.session.id },
    });
    assert.equal(saved.secondFactorVerified, false);
    assert.equal(
      saved.token,
      createHash('sha256').update(rawToken).digest('hex'),
    );
    assert.deepEqual(await technical.access('super-admin'), {
      role: 'super_admin',
    });
    await technical.access('admin', 403);
    await technical.access('guide', 403);
    await technical.call('/two-factor/disable', { password }, 403);
    await technical.call('/admin/impersonate-user', { userId: rootId }, 403);
    await technical.call(
      '/managed-accounts/create',
      { email: adminEmail, fullName: 'Operations' },
      403,
      {
        origin: 'https://foreign.example',
      },
    );
    assert.equal(technical.headers()['access-control-allow-origin'], undefined);

    const { account: admin, temporaryPassword: adminTemporary } =
      await technical.call(
        '/managed-accounts/create',
        { email: adminEmail, fullName: 'Operations' },
        201,
      );
    assert.equal(technical.headers()['cache-control'], 'no-store');
    assert.equal(admin.role, 'admin');
    assert.equal(admin.mustChangePassword, true);
    await assert.rejects(
      bootstrapSuperAdmin(db, { ...rootInput, email: adminEmail }),
    );

    const business = browser(port);
    await business.call('/sign-in/email', {
      email: adminEmail,
      password: adminTemporary,
    });
    await business.me(403);
    await business.access('admin', 403);
    await business.call(
      '/two-factor/enable',
      { password: adminTemporary },
      403,
    );
    await business.call(
      '/change-password',
      { currentPassword: adminTemporary, newPassword },
      403,
    );
    await business.call(
      '/password/change',
      { currentPassword: adminTemporary, newPassword: adminTemporary },
      400,
    );
    await business.call('/password/change', {
      currentPassword: adminTemporary,
      newPassword,
    });
    assert.equal(await business.call('/get-session'), null);
    await business.call('/sign-in/email', {
      email: adminEmail,
      password: newPassword,
    });
    await business.me(403);
    await business.call(
      '/managed-accounts/create',
      { email: guideEmail, fullName: 'Field Guide' },
      403,
    );

    const factor = await business.call('/two-factor/enable', {
      password: newPassword,
    });
    const adminOtp = otpFromUri(factor.totpURI);
    await business.call('/two-factor/verify-totp', {
      code: await adminOtp.totp(),
    });
    await business.me(403);
    await business.call('/managed-accounts/list', null, 403);
    await business.call('/sign-out', {});

    const adminLogin = browser(port);
    assert.equal(
      (
        await adminLogin.call('/sign-in/email', {
          email: adminEmail,
          password: newPassword,
        })
      ).twoFactorRedirect,
      true,
    );
    assert.equal(await adminLogin.call('/get-session'), null);
    await adminLogin.call('/managed-accounts/list', null, 401);
    await adminLogin.call('/two-factor/verify-totp', {
      code: await adminOtp.totp(),
    });
    assert.equal((await adminLogin.me()).role, 'admin');
    assert.deepEqual(await adminLogin.access('admin'), { role: 'admin' });
    await adminLogin.access('super-admin', 403);
    await adminLogin.access('guide', 403);
    await adminLogin.call('/two-factor/generate-backup-codes', {
      password: newPassword,
    });
    await adminLogin.call(
      '/admin/create-user',
      { email: guideEmail, role: 'super_admin' },
      403,
    );
    await adminLogin.call(
      '/admin/set-role',
      { userId: admin.id, role: 'super_admin' },
      403,
    );
    await adminLogin.call(
      '/admin/set-user-password',
      { userId: rootId, newPassword },
      403,
    );
    await adminLogin.call(
      '/managed-accounts/create',
      { email: guideEmail, fullName: 'Field Guide', role: 'super_admin' },
      400,
    );
    await adminLogin.call('/managed-accounts/recover', { userId: rootId }, 404);
    await adminLogin.call(
      '/managed-accounts/revoke-sessions',
      { userId: rootId },
      404,
    );
    const { account: field, temporaryPassword: guideTemporary } =
      await adminLogin.call(
        '/managed-accounts/create',
        { email: guideEmail, fullName: 'Field Guide' },
        201,
      );
    assert.equal(field.role, 'guide');
    assert.deepEqual(
      (await adminLogin.call('/managed-accounts/list')).accounts.map(
        ({ id }) => id,
      ),
      [field.id],
    );
    assert.deepEqual(
      (await technical.call('/managed-accounts/list')).accounts.map(
        ({ id }) => id,
      ),
      [admin.id],
    );
    await technical.call(
      '/managed-accounts/recover',
      { userId: field.id },
      404,
    );

    const guide = browser(port);
    await guide.call('/sign-in/email', {
      email: guideEmail,
      password: guideTemporary,
    });
    await guide.me(403);
    await guide.call('/password/change', {
      currentPassword: guideTemporary,
      newPassword,
    });
    await guide.call('/sign-in/email', {
      email: guideEmail,
      password: newPassword,
    });
    assert.equal((await guide.me()).role, 'guide');
    assert.deepEqual(await guide.access('guide'), { role: 'guide' });
    await guide.access('admin', 403);
    await guide.access('super-admin', 403);
    await guide.call(
      '/managed-accounts/create',
      { email: 'other@example.test', fullName: 'Other' },
      403,
    );
    await guide.call('/managed-accounts/recover', { userId: admin.id }, 403);
    await guide.call('/update-user', { role: 'admin' }, 400);
    await guide.call('/update-user', { name: 'Updated Name' });
    assert.equal((await guide.me()).name, 'Updated Name');
    const guideSession = await guide.call('/get-session');
    await db.session.update({
      where: { id: guideSession.session.id },
      data: { expiresAt: new Date(0) },
    });
    await guide.me(401);
    assert.equal(await guide.call('/get-session'), null);

    const optionalGuide = browser(port);
    await optionalGuide.call('/sign-in/email', {
      email: guideEmail,
      password: newPassword,
    });
    const guideFactor = await optionalGuide.call('/two-factor/enable', {
      password: newPassword,
    });
    const guideOtp = otpFromUri(guideFactor.totpURI);
    await optionalGuide.call('/two-factor/verify-totp', {
      code: await guideOtp.totp(),
    });
    await optionalGuide.call('/sign-out', {});
    assert.equal(
      (
        await optionalGuide.call('/sign-in/email', {
          email: guideEmail,
          password: newPassword,
        })
      ).twoFactorRedirect,
      true,
    );
    await optionalGuide.access('guide', 401);
    await optionalGuide.call('/two-factor/verify-totp', {
      code: await guideOtp.totp(),
    });
    await optionalGuide.access('guide');
    await optionalGuide.call('/two-factor/disable', { password: newPassword });
    await optionalGuide.call('/revoke-sessions', {});
    assert.equal(await optionalGuide.call('/get-session'), null);

    const roleSession = browser(port);
    await roleSession.call('/sign-in/email', {
      email: guideEmail,
      password: newPassword,
    });
    await roleSession.me();
    await db.user.update({ where: { id: field.id }, data: { role: 'admin' } });
    assert.equal(await roleSession.call('/get-session'), null);
    await roleSession.me(401);
    await db.user.update({ where: { id: field.id }, data: { role: 'guide' } });

    const fieldLogin = browser(port);
    await fieldLogin.call('/sign-in/email', {
      email: guideEmail,
      password: newPassword,
    });
    await adminLogin.call('/managed-accounts/revoke-sessions', {
      userId: field.id,
    });
    assert.equal(await fieldLogin.call('/get-session'), null);
    await fieldLogin.call('/sign-in/email', {
      email: guideEmail,
      password: newPassword,
    });
    const guideRecovery = await adminLogin.call('/managed-accounts/recover', {
      userId: field.id,
    });
    assert.equal(await fieldLogin.call('/get-session'), null);
    await fieldLogin.call('/sign-in/email', {
      email: guideEmail,
      password: guideRecovery.temporaryPassword,
    });
    await fieldLogin.me(403);
    await adminLogin.call('/managed-accounts/update', {
      userId: field.id,
      isActive: false,
    });
    assert.equal(await fieldLogin.call('/get-session'), null);
    await browser(port).call(
      '/sign-in/email',
      { email: guideEmail, password: guideRecovery.temporaryPassword },
      401,
    );

    const pending = browser(port);
    assert.equal(
      (
        await pending.call('/sign-in/email', {
          email: adminEmail,
          password: newPassword,
        })
      ).twoFactorRedirect,
      true,
    );
    const adminRecovery = await technical.call('/managed-accounts/recover', {
      userId: admin.id,
    });
    assert.equal(await adminLogin.call('/get-session'), null);
    await pending.call(
      '/two-factor/verify-totp',
      { code: await adminOtp.totp() },
      401,
    );
    await pending.call('/sign-in/email', {
      email: adminEmail,
      password: adminRecovery.temporaryPassword,
    });
    await pending.me(403);

    assert.ok(
      await bootstrapSuperAdmin(db, {
        ...rootInput,
        password: newPassword,
        recover: true,
      }),
    );
    assert.equal(await technical.call('/get-session'), null);
    const audit = await db.accountAudit.findMany();
    assert.deepEqual(
      new Set(audit.map(({ action }) => action)),
      new Set([
        'SUPER_ADMIN_BOOTSTRAPPED',
        'ACCOUNT_CREATED',
        'PASSWORD_CHANGED',
        'TWO_FACTOR_ENROLLED',
        'BACKUP_CODES_REGENERATED',
        'SESSIONS_REVOKED',
        'PASSWORD_RESET',
        'ACCOUNT_DEACTIVATED',
        'SUPER_ADMIN_RECOVERED',
        'ROLE_CHANGED',
      ]),
    );
    assert.equal(
      audit.filter(({ action }) => action === 'SUPER_ADMIN_BOOTSTRAPPED')
        .length,
      1,
    );
    const changes = audit.filter(({ action }) => action === 'ROLE_CHANGED');
    assert.equal(changes.length, 2);
    assert.deepEqual(
      new Set(
        changes.map(({ previousRole, role }) => previousRole + ' to ' + role),
      ),
      new Set(['guide to admin', 'admin to guide']),
    );
    for (const change of changes) {
      assert.equal(change.targetId, field.id);
      assert.equal(change.actorId, null);
    }
    assert.ok(await db.rateLimit.count());
  } finally {
    await app.close();
    await db.$disconnect();
  }
});

test('application permissions isolate technical, business, and guide access', () => {
  assert.deepEqual(Object.keys(roles), ['super_admin', 'admin', 'guide']);
  assert.equal(
    roles.super_admin.authorize({ system: ['maintain'] }).success,
    true,
  );
  assert.equal(
    roles.super_admin.authorize({ business: ['manage'] }).success,
    false,
  );
  assert.equal(roles.admin.authorize({ business: ['manage'] }).success, true);
  assert.equal(roles.admin.authorize({ system: ['maintain'] }).success, false);
  assert.equal(
    roles.guide.authorize({ guideAccounts: ['create'] }).success,
    false,
  );
});
