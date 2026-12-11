const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { test } = require('node:test');
const { createOTP } = require('@better-auth/utils/otp');
const {
  browser,
  otpFromUri,
  origin,
  webOrigin,
} = require('./auth-http-client.cjs');
const {
  bootstrapSuperAdmin,
} = require('../dist/src/auth/cli/bootstrap-super-admin.js');
const {
  createDatabase,
} = require('../dist/src/auth/providers/auth-database.provider.js');
const { createApp } = require('../dist/src/main.js');

const password = 'workforce-test-password';
const prefix = '/api/v1/staff';
const guideData = {
  fullName: 'Tashi Guide',
  phone: '+9779800000000',
  type: 'GUIDE',
  employmentType: 'FREELANCE',
  licenseExpiresAt: '2020-01-01',
  languages: ['Nepali', 'English'],
  expertise: ['High altitude'],
  yearsOfExperience: 8,
  dailyRate: '8500.50',
  notes: 'Private scheduling note',
};
const leave = {
  startDate: '2031-02-10',
  endDate: '2031-02-12',
  reason: 'Leave',
};

function staff(client, method, path, body, status = 200, headers) {
  return client.request(prefix + path, body, status, headers, method);
}

async function changeTemporaryPassword(client, email, temporaryPassword) {
  await client.call('/sign-in/email', { email, password: temporaryPassword });
  await client.call('/password/change', {
    currentPassword: temporaryPassword,
    newPassword: password,
  });
  return client.call('/sign-in/email', { email, password });
}

test('workforce CRUD, role and ownership checks, linking, revocation and availability through Nest HTTP', async () => {
  const url = process.env.STAFF_TEST_DATABASE_URL;
  assert.ok(
    url && new URL(url).pathname.endsWith('_test'),
    'Use a migrated disposable workforce database.',
  );
  const secret = randomBytes(32).toString('hex');
  process.env.DATABASE_URL = url;
  process.env.BETTER_AUTH_SECRET = secret;
  process.env.BETTER_AUTH_URL = origin;
  process.env.BETTER_AUTH_TRUSTED_ORIGINS = webOrigin;
  process.env.NODE_ENV = 'test';

  const db = createDatabase(url);
  const app = await createApp();
  try {
    assert.equal(await db.user.count(), 0, 'Use an empty migrated database.');
    assert.equal(await db.staffMember.count(), 0);
    await app.listen(0, '127.0.0.1');
    const port = app.getHttpServer().address().port;
    const stranger = browser(port);
    await staff(stranger, 'GET', '', undefined, 401);
    const docs = await stranger.request('/api/docs-json', undefined, 200);
    assert.ok(docs.paths['/api/v1/staff/me'].get);
    assert.ok(docs.paths['/api/v1/staff/{id}/guide-login'].post.requestBody);

    const root = browser(port);
    const rootEmail = 'technical@example.test';
    const totpSecret = randomBytes(24).toString('hex');
    const otp = createOTP(totpSecret);
    await bootstrapSuperAdmin(db, {
      email: rootEmail,
      fullName: 'Technical Administrator',
      password,
      secret,
      totpSecret,
      totpCode: await otp.totp(),
    });
    await root.call('/sign-in/email', { email: rootEmail, password });
    await root.call('/two-factor/verify-totp', { code: await otp.totp() });
    await staff(root, 'GET', '', undefined, 403);
    await staff(root, 'POST', '', guideData, 403);

    const admin = browser(port);
    const adminEmail = 'operations@example.test';
    const adminAccount = await root.call(
      '/managed-accounts/create',
      {
        email: adminEmail,
        fullName: 'Business Administrator',
      },
      201,
    );
    await changeTemporaryPassword(
      admin,
      adminEmail,
      adminAccount.temporaryPassword,
    );
    const enrollment = await admin.call('/two-factor/enable', { password });
    const adminOtp = otpFromUri(enrollment.totpURI);
    await admin.call('/two-factor/verify-totp', {
      code: await adminOtp.totp(),
    });
    await admin.call('/sign-out', {});
    const business = browser(port);
    await business.call('/sign-in/email', { email: adminEmail, password });
    await business.call('/two-factor/verify-totp', {
      code: await adminOtp.totp(),
    });

    await staff(business, 'POST', '', guideData, 403, {
      Origin: 'https://untrusted.example',
    });
    await staff(business, 'POST', '', { ...guideData, dailyRate: -1 }, 400);
    await staff(
      business,
      'POST',
      '',
      { ...guideData, dailyRate: '1.001' },
      400,
    );
    await staff(
      business,
      'POST',
      '',
      { ...guideData, yearsOfExperience: -1 },
      400,
    );
    await staff(
      business,
      'POST',
      '',
      { ...guideData, languages: ['Nepali', 12] },
      400,
    );
    await staff(
      business,
      'POST',
      '',
      { ...guideData, userId: adminAccount.account.id },
      400,
    );
    const { staff: guide } = await staff(business, 'POST', '', guideData, 201);
    assert.equal(guide.licenseExpired, true);
    assert.equal(guide.dailyRate, '8500.5');
    assert.equal(guide.licenseExpiresAt, '2020-01-01');

    const { staff: assistant } = await staff(
      business,
      'POST',
      '',
      {
        ...guideData,
        fullName: 'Tashi Assistant',
        type: 'ASSISTANT_GUIDE',
      },
      201,
    );
    const { staff: porter } = await staff(
      business,
      'POST',
      '',
      {
        fullName: 'Pemba Porter',
        phone: '+9779811111111',
        type: 'PORTER',
        employmentType: 'SEASONAL',
      },
      201,
    );
    assert.deepEqual(porter.languages, []);
    assert.equal(porter.userId, null);
    await staff(
      business,
      'POST',
      '/' + porter.id + '/guide-login',
      { email: 'porter@example.test' },
      409,
    );
    await staff(business, 'PATCH', '/' + porter.id + '/status', {
      isActive: false,
    });
    const listed = await staff(
      business,
      'GET',
      '?search=Tashi&employmentType=FREELANCE&isActive=true&offset=1&limit=1',
    );
    assert.equal(listed.total, 2);
    assert.deepEqual(
      listed.staff.map(({ id }) => id),
      [guide.id],
    );
    assert.deepEqual(
      (await staff(business, 'GET', '?type=PORTER&isActive=false')).staff.map(
        ({ id }) => id,
      ),
      [porter.id],
    );
    await staff(business, 'GET', '?isActive=no', undefined, 400);
    const updated = (
      await staff(business, 'PATCH', '/' + guide.id, { dailyRate: 9000 })
    ).staff;
    assert.deepEqual(updated.languages, guideData.languages);
    assert.equal(updated.dailyRate, '9000');
    assert.equal(
      (await staff(business, 'GET', '/' + guide.id)).staff.notes,
      guideData.notes,
    );

    const adminSession = (await business.call('/get-session')).session;
    await db.session.update({
      where: { id: adminSession.id },
      data: { createdAt: new Date(Date.now() - 16 * 60 * 1000) },
    });
    await staff(
      business,
      'POST',
      '/' + guide.id + '/guide-login',
      { email: 'stale@example.test' },
      403,
    );
    await db.session.update({
      where: { id: adminSession.id },
      data: { createdAt: new Date() },
    });

    const existingEmail = 'assistant@example.test';
    const existing = await business.call(
      '/managed-accounts/create',
      {
        email: existingEmail,
        fullName: 'Existing Guide Account',
      },
      201,
    );
    const assistantBrowser = browser(port);
    await changeTemporaryPassword(
      assistantBrowser,
      existingEmail,
      existing.temporaryPassword,
    );
    await staff(assistantBrowser, 'GET', '/me', undefined, 403);
    await staff(
      business,
      'POST',
      '/' + assistant.id + '/guide-login',
      { userId: adminAccount.account.id },
      404,
    );
    await staff(
      business,
      'POST',
      '/' + assistant.id + '/guide-login',
      { userId: existing.account.id },
      201,
    );
    assert.equal(await assistantBrowser.call('/get-session'), null);
    await staff(
      business,
      'POST',
      '/' + guide.id + '/guide-login',
      { userId: existing.account.id },
      409,
    );
    await staff(
      business,
      'POST',
      '/' + guide.id + '/guide-login',
      { email: existingEmail },
      409,
    );
    assert.equal(
      (await staff(business, 'GET', '/' + guide.id)).staff.userId,
      null,
    );

    const guideEmail = 'guide@example.test';
    const guideAccount = await staff(
      business,
      'POST',
      '/' + guide.id + '/guide-login',
      { email: guideEmail },
      201,
    );
    assert.equal(business.headers()['cache-control'], 'no-store');
    assert.equal(guideAccount.account.mustChangePassword, true);
    assert.equal(
      (await staff(business, 'GET', '/' + guide.id)).staff.userId,
      guideAccount.account.id,
    );
    await staff(
      business,
      'POST',
      '/' + guide.id + '/guide-login',
      { email: 'duplicate@example.test' },
      409,
    );
    assert.equal(
      await db.user.count({ where: { email: 'duplicate@example.test' } }),
      0,
    );
    await staff(business, 'PATCH', '/' + guide.id, { type: 'PORTER' }, 409);

    const guideBrowser = browser(port);
    await guideBrowser.call('/sign-in/email', {
      email: guideEmail,
      password: guideAccount.temporaryPassword,
    });
    await staff(guideBrowser, 'GET', '/me', undefined, 403);
    await guideBrowser.call('/password/change', {
      currentPassword: guideAccount.temporaryPassword,
      newPassword: password,
    });
    await guideBrowser.call('/sign-in/email', { email: guideEmail, password });
    const own = (await staff(guideBrowser, 'GET', '/me')).staff;
    assert.equal(own.id, guide.id);
    assert.equal(Object.hasOwn(own, 'notes'), false);
    assert.equal(Object.hasOwn(own, 'userId'), false);
    await staff(guideBrowser, 'GET', '/' + assistant.id, undefined, 403);
    await staff(guideBrowser, 'POST', '', guideData, 403);
    for (const fields of [
      { dailyRate: 10 },
      { isActive: false },
      { role: 'admin' },
      { type: 'PORTER' },
      { notes: 'private' },
    ]) {
      await staff(guideBrowser, 'PATCH', '/me', fields, 400);
    }
    const personal = (
      await staff(guideBrowser, 'PATCH', '/me', { phone: '+9779822222222' })
    ).staff;
    assert.equal(personal.phone, '+9779822222222');
    assert.equal(personal.dailyRate, '9000');

    await staff(
      business,
      'POST',
      '/' + guide.id + '/availability',
      { ...leave, startDate: '2031-02-30' },
      400,
    );
    await staff(
      business,
      'POST',
      '/' + guide.id + '/availability',
      { ...leave, endDate: '2031-02-09' },
      400,
    );
    const blocked = (
      await staff(
        business,
        'POST',
        '/' + assistant.id + '/availability',
        leave,
        201,
      )
    ).period;
    await staff(
      guideBrowser,
      'DELETE',
      '/me/availability/' + blocked.id,
      undefined,
      404,
    );
    const overlapping = await Promise.all(
      [
        staff(guideBrowser, 'POST', '/me/availability', leave, 201),
        staff(business, 'POST', '/' + guide.id + '/availability', leave, 201),
      ].map((request) =>
        request.then((data) => ({ data })).catch((error) => ({ error })),
      ),
    );
    const accepted = overlapping.filter(({ data }) => data);
    const rejected = overlapping.filter(({ error }) => error);
    assert.equal(accepted.length, 1);
    assert.equal(rejected.length, 1);
    assert.equal(rejected[0].error.actual, 409);
    const period = accepted[0].data.period;
    assert.equal(period.startDate, leave.startDate);
    await staff(
      guideBrowser,
      'POST',
      '/me/availability',
      { startDate: leave.endDate, endDate: '2031-02-15' },
      409,
    );
    assert.deepEqual(
      (await staff(guideBrowser, 'GET', '/me/availability')).availability.map(
        ({ id }) => id,
      ),
      [period.id],
    );
    await staff(
      guideBrowser,
      'DELETE',
      '/me/availability/' + period.id,
      undefined,
      204,
    );
    assert.deepEqual(
      (await staff(business, 'GET', '/' + guide.id + '/availability'))
        .availability,
      [],
    );
    await staff(
      business,
      'DELETE',
      '/' + assistant.id + '/availability/' + blocked.id,
      undefined,
      204,
    );

    await staff(business, 'PATCH', '/' + guide.id + '/status', {
      isActive: false,
    });
    assert.equal(await guideBrowser.call('/get-session'), null);
    await staff(guideBrowser, 'GET', '/me', undefined, 401);
    const login = browser(port);
    await login.call('/sign-in/email', { email: guideEmail, password }, 401);
    await business.call(
      '/managed-accounts/update',
      { userId: guideAccount.account.id, isActive: true },
      409,
    );
    const inactive = await db.user.findUniqueOrThrow({
      where: { id: guideAccount.account.id },
    });
    assert.equal(inactive.isActive, false);
    assert.equal(
      await db.session.count({
        where: { userId: inactive.id, revokedAt: null },
      }),
      0,
    );
    assert.equal(
      await db.accountAudit.count({
        where: {
          action: 'ACCOUNT_DEACTIVATED',
          targetId: inactive.id,
          actorId: adminAccount.account.id,
        },
      }),
      1,
    );

    await staff(business, 'PATCH', '/' + guide.id + '/status', {
      isActive: true,
    });
    await login.call('/sign-in/email', { email: guideEmail, password }, 401);
    await business.call('/managed-accounts/update', {
      userId: inactive.id,
      isActive: true,
    });
    await login.call('/sign-in/email', { email: guideEmail, password });
    await staff(login, 'GET', '/me');
  } finally {
    await app.close();
    await db.$disconnect();
  }
});
