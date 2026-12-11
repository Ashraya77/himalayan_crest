const { randomBytes } = require('node:crypto');
const { createOTP } = require('@better-auth/utils/otp');
const { browser, otpFromUri } = require('./auth-http-client.cjs');
const {
  bootstrapSuperAdmin,
} = require('../dist/src/auth/cli/bootstrap-super-admin.js');
const password = 'integration-test-password';

async function signInTemporary(client, email, temporaryPassword) {
  await client.call('/sign-in/email', { email, password: temporaryPassword });
  await client.call('/password/change', {
    currentPassword: temporaryPassword,
    newPassword: password,
  });
  await client.call('/sign-in/email', { email, password });
}

async function createRoleFixtures(db, port, secret) {
  const technical = browser(port);
  const rootEmail = 'fixture-root@example.test';
  const totpSecret = randomBytes(24).toString('hex');
  const otp = createOTP(totpSecret);
  await bootstrapSuperAdmin(db, {
    email: rootEmail,
    fullName: 'Technical Admin',
    password,
    secret,
    totpSecret,
    totpCode: await otp.totp(),
  });
  await technical.call('/sign-in/email', { email: rootEmail, password });
  await technical.call('/two-factor/verify-totp', { code: await otp.totp() });
  const email = 'fixture-admin@example.test';
  const credential = await technical.call(
    '/managed-accounts/create',
    { fullName: 'Operations Admin', email },
    201,
  );
  const setup = browser(port);
  await signInTemporary(setup, email, credential.temporaryPassword);
  const { totpURI } = await setup.call('/two-factor/enable', { password });
  const adminOtp = otpFromUri(totpURI);
  await setup.call('/two-factor/verify-totp', { code: await adminOtp.totp() });
  await setup.call('/sign-out', {});
  const admin = browser(port);
  await admin.call('/sign-in/email', { email, password });
  await admin.call('/two-factor/verify-totp', { code: await adminOtp.totp() });
  const guides = [];
  for (const label of ['lead', 'assistant', 'outsider']) {
    const guideEmail = 'fixtures-' + label + '@example.test';
    const created = await admin.call(
      '/managed-accounts/create',
      { fullName: 'Guide ' + label, email: guideEmail },
      201,
    );
    const client = browser(port);
    await signInTemporary(client, guideEmail, created.temporaryPassword);
    const staff = await db.staffMember.create({
      data: {
        userId: created.account.id,
        fullName: 'Guide ' + label,
        phone: '+9779800000001',
        type: label === 'assistant' ? 'ASSISTANT_GUIDE' : 'GUIDE',
        employmentType: 'FREELANCE',
        licenseNumber: 'LICENSE-' + label,
        licenseExpiresAt: new Date('2099-01-01T00:00:00Z'),
        languages: [],
        expertise: [],
        emergencyContactPhone: '+9779800000999',
        notes: 'Private staff notes',
      },
    });
    guides.push({ client, staff, userId: created.account.id });
  }
  return { technical, admin, guides };
}

module.exports = { createRoleFixtures };
