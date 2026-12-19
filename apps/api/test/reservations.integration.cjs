const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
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

const password = 'reservation-test-password';
const reservation = {
  startDate: '2032-05-02',
  endDate: '2032-05-06',
  groupSize: 1,
  totalAmount: '48000.125',
  currency: 'npr',
};
const contact = { fullName: 'Sample Customer', email: 'customer@example.test' };

function route(client, method, path, data, status = 200, headers) {
  return client.request('/api/v1' + path, data, status, headers, method);
}

async function changeTemporaryPassword(client, email, temporaryPassword) {
  await client.call('/sign-in/email', { email, password: temporaryPassword });
  await client.call('/password/change', {
    currentPassword: temporaryPassword,
    newPassword: password,
  });
  return client.call('/sign-in/email', { email, password });
}

test('customer, inquiry and reservation HTTP flows preserve ownership, privacy and transaction invariants', async () => {
  const url = process.env.RESERVATIONS_TEST_DATABASE_URL;
  assert.ok(
    url && new URL(url).pathname.endsWith('_test'),
    'Use a migrated disposable reservations database.',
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
    assert.equal(await db.user.count(), 0);
    assert.equal(await db.customer.count(), 0);
    assert.equal(await db.booking.count(), 0);
    await app.listen(0, '127.0.0.1');
    const port = app.getHttpServer().address().port;

    const visitor = browser(port);
    const docs = await visitor.request('/api/docs-json', undefined, 200);
    assert.ok(docs.paths['/api/v1/inquiries'].post);
    assert.ok(docs.paths['/api/v1/admin/customers'].post);
    assert.ok(docs.paths['/api/v1/admin/inquiries/{id}/convert'].post);
    assert.ok(docs.paths['/api/v1/admin/bookings/{id}/travelers'].post);
    assert.equal(Object.hasOwn(docs.paths['/api/v1/inquiries'], 'get'), false);

    for (const path of [
      '/admin/customers',
      '/admin/inquiries',
      '/admin/bookings',
    ]) {
      await route(visitor, 'GET', path, undefined, 401);
    }
    await route(visitor, 'GET', '/inquiries', undefined, 404);

    const technical = browser(port);
    const rootEmail = 'reservations-root@example.test';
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
    await technical.call('/sign-in/email', { email: rootEmail, password });
    await technical.call('/two-factor/verify-totp', { code: await otp.totp() });
    for (const path of [
      '/admin/customers',
      '/admin/inquiries',
      '/admin/bookings',
    ]) {
      await route(technical, 'GET', path, undefined, 403);
      await route(technical, 'POST', path, contact, 403);
    }

    const adminEmail = 'reservations-admin@example.test';
    const adminAccount = await technical.call(
      '/managed-accounts/create',
      { email: adminEmail, fullName: 'Reservations Admin' },
      201,
    );
    const setup = browser(port);
    await changeTemporaryPassword(
      setup,
      adminEmail,
      adminAccount.temporaryPassword,
    );
    const { totpURI } = await setup.call('/two-factor/enable', { password });
    const adminOtp = otpFromUri(totpURI);
    await setup.call('/two-factor/verify-totp', {
      code: await adminOtp.totp(),
    });
    await setup.call('/sign-out', {});
    const admin = browser(port);
    await admin.call('/sign-in/email', { email: adminEmail, password });
    await admin.call('/two-factor/verify-totp', {
      code: await adminOtp.totp(),
    });

    const guideEmail = 'reservations-guide@example.test';
    const guideAccount = await admin.call(
      '/managed-accounts/create',
      { email: guideEmail, fullName: 'Guide' },
      201,
    );
    const guide = browser(port);
    await changeTemporaryPassword(
      guide,
      guideEmail,
      guideAccount.temporaryPassword,
    );
    for (const path of [
      '/admin/customers',
      '/admin/inquiries',
      '/admin/bookings',
    ]) {
      await route(guide, 'GET', path, undefined, 403);
    }

    const destination = await db.destination.create({
      data: { name: 'Annapurna', slug: 'annapurna' },
    });
    const otherDestination = await db.destination.create({
      data: { name: 'Hidden Region', slug: 'hidden-region', isActive: false },
    });
    const samplePackage = {
      title: 'Annapurna Ridge',
      summary: 'Two hours on a ridge.',
      description: 'A day hike in the Annapurna foothills.',
      type: 'DAY_HIKE',
      difficulty: 'EASY',
      durationDays: 1,
      startingPrice: '15000',
      currency: 'NPR',
      bestMonths: [],
      highlights: [],
      inclusions: [],
      exclusions: [],
    };
    const trek = await db.trekPackage.create({
      data: {
        ...samplePackage,
        slug: 'annapurna-ridge',
        status: 'PUBLISHED',
        publishedAt: new Date(),
        destinationId: destination.id,
      },
    });
    const archived = await db.trekPackage.create({
      data: {
        ...samplePackage,
        slug: 'archived',
        status: 'ARCHIVED',
        destinationId: destination.id,
      },
    });
    const hidden = await db.trekPackage.create({
      data: {
        ...samplePackage,
        slug: 'hidden',
        status: 'PUBLISHED',
        publishedAt: new Date(),
        destinationId: otherDestination.id,
      },
    });
    const draft = await db.trekPackage.create({
      data: {
        ...samplePackage,
        slug: 'draft',
        destinationId: destination.id,
      },
    });

    await route(visitor, 'POST', '/inquiries', contact, 403, {
      origin: 'https://foreign.example',
    });
    await route(visitor, 'POST', '/inquiries', contact, 415, {
      'content-type': 'text/plain',
    });
    await route(
      visitor,
      'POST',
      '/inquiries',
      { ...contact, message: 'x'.repeat(9000) },
      413,
    );
    await route(
      visitor,
      'POST',
      '/inquiries',
      { fullName: 'Missing Contact' },
      400,
    );
    for (const fields of [
      { status: 'NEGOTIATING' },
      { quotedAmount: '1' },
      { customerId: randomUUID() },
      { notes: 'private' },
      { source: 'REFERRAL' },
    ]) {
      await route(
        browser(port),
        'POST',
        '/inquiries',
        { ...contact, ...fields },
        400,
      );
    }
    for (const id of [hidden.id, archived.id, draft.id, randomUUID()]) {
      await route(
        browser(port),
        'POST',
        '/inquiries',
        { ...contact, packageId: id },
        404,
      );
    }
    const website = browser(port);
    for (let i = 0; i < 5; i++) {
      const received = await route(
        website,
        'POST',
        '/inquiries',
        {
          ...contact,
          fullName: 'Website Inquiry ' + i,
          packageId: trek.id,
          preferredStartDate: '2032-05-01',
          groupSize: 2,
          message: 'Is this available?',
        },
        201,
      );
      assert.deepEqual(received, { received: true });
      assert.equal(website.headers()['cache-control'], 'no-store');
    }
    await route(website, 'POST', '/inquiries', contact, 429, {
      'x-forwarded-for': '203.0.113.4',
    });
    assert.ok(Number(website.headers()['retry-after']) > 0);
    const websiteInbox = await route(
      admin,
      'GET',
      '/admin/inquiries?source=WEBSITE&offset=1&limit=1',
    );
    assert.equal(websiteInbox.total, 5);
    assert.equal(websiteInbox.inquiries.length, 1);
    assert.equal(websiteInbox.inquiries[0].customerId, null);
    assert.equal(websiteInbox.inquiries[0].status, 'NEW');
    assert.equal(websiteInbox.inquiries[0].preferredStartDate, '2032-05-01');

    await route(
      admin,
      'POST',
      '/admin/customers',
      { fullName: 'No Contact' },
      400,
    );
    await route(
      admin,
      'POST',
      '/admin/customers',
      { ...contact, nationality: 'ZZ' },
      400,
    );
    const { customer } = await route(
      admin,
      'POST',
      '/admin/customers',
      { ...contact, nationality: 'np' },
      201,
    );
    const { customer: duplicate } = await route(
      admin,
      'POST',
      '/admin/customers',
      contact,
      201,
    );
    assert.notEqual(customer.id, duplicate.id);
    assert.equal(customer.nationality, 'NP');
    const customerPath = '/admin/customers/' + customer.id;
    await route(admin, 'PATCH', customerPath, { email: null }, 400);
    const changed = await route(admin, 'PATCH', customerPath, {
      phone: '+977 9800000000',
      preferredLanguage: 'Nepali',
    });
    assert.equal(changed.customer.phone, '+977 9800000000');
    assert.equal(
      (await route(admin, 'GET', customerPath)).customer.id,
      customer.id,
    );
    assert.equal(admin.headers()['cache-control'], 'no-store');
    await route(
      admin,
      'PATCH',
      '/admin/customers/' + duplicate.id + '/status',
      { isActive: false },
    );
    assert.deepEqual(
      (
        await route(
          admin,
          'GET',
          '/admin/customers?isActive=true&search=Sample&limit=1',
        )
      ).customers.map(({ id }) => id),
      [customer.id],
    );

    await route(
      admin,
      'POST',
      '/admin/inquiries',
      { ...contact, source: 'PHONE', preferredStartDate: '2032-02-30' },
      400,
    );
    await route(
      admin,
      'POST',
      '/admin/inquiries',
      {
        ...contact,
        source: 'PHONE',
        preferredStartDate: '2032-05-07',
        preferredEndDate: '2032-05-01',
      },
      400,
    );
    const { inquiry } = await route(
      admin,
      'POST',
      '/admin/inquiries',
      {
        ...contact,
        source: 'PHONE',
        packageId: trek.id,
        preferredStartDate: '2032-05-01',
      },
      201,
    );
    const inquiryPath = '/admin/inquiries/' + inquiry.id;
    await route(
      admin,
      'PATCH',
      inquiryPath + '/status',
      { status: 'CONVERTED' },
      400,
    );
    const edited = await route(admin, 'PATCH', inquiryPath, {
      expectedUpdatedAt: inquiry.updatedAt,
      status: 'CONTACTED',
      notes: 'Called customer',
    });
    assert.equal(edited.inquiry.status, 'CONTACTED');
    assert.equal(edited.inquiry.notes, 'Called customer');
    await route(admin, 'PATCH', inquiryPath, {
      expectedUpdatedAt: '2000-01-01T00:00:00.000Z',
      notes: 'Stale edit',
    }, 409);
    await route(admin, 'PATCH', inquiryPath, { status: 'NEW' }, 409);
    await route(admin, 'PATCH', inquiryPath, { status: 'CONVERTED' }, 400);
    await route(admin, 'PATCH', inquiryPath + '/status', {
      status: 'NEGOTIATING',
    });
    await route(admin, 'PATCH', inquiryPath, { quotedAmount: '10' }, 400);
    await route(
      admin,
      'PATCH',
      inquiryPath,
      { quotedAmount: '-10', quotedCurrency: 'USD' },
      400,
    );
    await route(
      admin,
      'PATCH',
      inquiryPath,
      { quotedAmount: '10', quotedCurrency: 'QQQ' },
      400,
    );
    await route(admin, 'PATCH', inquiryPath, {
      customerId: customer.id,
      quotedAmount: '49900.00',
      quotedCurrency: 'USD',
      notes: 'Private negotiation',
      nextFollowUpAt: '2032-04-20T10:00:00+05:45',
    });
    await route(
      admin,
      'PATCH',
      inquiryPath,
      { preferredEndDate: '2032-04-30' },
      400,
    );
    const followUps = await route(
      admin,
      'GET',
      '/admin/inquiries?source=PHONE&status=NEGOTIATING&followUpDate=2032-04-20&packageId=' +
        trek.id,
    );
    assert.equal(followUps.total, 1);
    assert.equal(
      followUps.inquiries[0].nextFollowUpAt,
      '2032-04-20T04:15:00.000Z',
    );
    const queue = (name) => route(admin, 'GET', '/admin/inquiries?packageId=' + trek.id + '&queue=' + name);
    const includesInquiry = (page) => page.inquiries.some(({ id }) => id === inquiry.id);
    assert.ok(includesInquiry(await queue('open')));
    await route(admin, 'PATCH', inquiryPath, { nextFollowUpAt: new Date(Date.now() + 3600000).toISOString() });
    assert.ok(includesInquiry(await queue('scheduled')));
    await route(admin, 'PATCH', inquiryPath, { nextFollowUpAt: new Date(Date.now() - 3600000).toISOString() });
    assert.ok(includesInquiry(await queue('overdue')));
    assert.ok(!includesInquiry(await queue('scheduled')));
    await route(admin, 'PATCH', inquiryPath + '/status', { status: 'CLOSED' });
    assert.ok(!includesInquiry(await queue('open')));
    assert.equal(
      (await route(admin, 'GET', inquiryPath)).inquiry.nextFollowUpAt,
      null,
    );
    await route(admin, 'POST', inquiryPath + '/convert', reservation, 409);
    await route(admin, 'PATCH', inquiryPath + '/status', { status: 'NEW' });
    await route(
      admin,
      'POST',
      inquiryPath + '/convert',
      { ...reservation, customerId: duplicate.id },
      409,
    );

    const results = await Promise.allSettled([
      route(admin, 'POST', inquiryPath + '/convert', reservation, 201),
      route(admin, 'POST', inquiryPath + '/convert', reservation, 201),
    ]);
    assert.equal(
      results.filter(({ status }) => status === 'fulfilled').length,
      1,
    );
    assert.equal(
      results.find(({ status }) => status === 'rejected').reason.actual,
      409,
    );
    const { booking } = results.find(
      ({ status }) => status === 'fulfilled',
    ).value;
    assert.equal(booking.customerId, customer.id);
    assert.equal(booking.inquiryId, inquiry.id);
    assert.equal(booking.source, 'PHONE');
    assert.equal(booking.startDate, reservation.startDate);
    assert.equal(booking.totalAmount, '48000.125');
    assert.equal(booking.currency, 'NPR');
    const converted = (await route(admin, 'GET', inquiryPath)).inquiry;
    assert.equal(converted.status, 'CONVERTED');
    assert.equal(converted.booking.id, booking.id);
    await route(admin, 'PATCH', inquiryPath, { notes: 'change history' }, 409);
    assert.equal(
      (await route(admin, 'GET', customerPath + '/inquiries')).inquiries[0].id,
      inquiry.id,
    );
    assert.equal(
      (await route(admin, 'GET', customerPath + '/bookings')).bookings[0].id,
      booking.id,
    );

    const unlinked = (
      await route(
        admin,
        'POST',
        '/admin/inquiries',
        { ...contact, source: 'EMAIL' },
        201,
      )
    ).inquiry;
    const unlinkedPath = '/admin/inquiries/' + unlinked.id;
    const before = await db.customer.count();
    await route(
      admin,
      'POST',
      unlinkedPath + '/convert',
      { ...reservation, packageId: hidden.id },
      409,
    );
    assert.equal(await db.customer.count(), before);
    assert.equal(
      (await route(admin, 'GET', unlinkedPath)).inquiry.status,
      'NEW',
    );
    const autoLinked = (
      await route(
        admin,
        'POST',
        unlinkedPath + '/convert',
        { ...reservation, packageId: trek.id },
        201,
      )
    ).booking;
    assert.notEqual(autoLinked.customerId, customer.id);
    assert.equal(await db.customer.count(), before + 1);

    const direct = {
      ...reservation,
      customerId: customer.id,
      packageId: trek.id,
      source: 'REFERRAL',
    };
    await route(
      admin,
      'POST',
      '/admin/bookings',
      { ...direct, packageId: randomUUID() },
      404,
    );
    await route(
      admin,
      'POST',
      '/admin/bookings',
      { ...direct, packageId: archived.id },
      409,
    );
    await route(
      admin,
      'POST',
      '/admin/bookings',
      { ...direct, customerId: duplicate.id },
      409,
    );
    for (const invalid of [
      { totalAmount: '-5' },
      { currency: 'ZZZ' },
      { endDate: '2032-05-01' },
      { groupSize: 0 },
      { status: 'COMPLETED' },
    ]) {
      await route(
        admin,
        'POST',
        '/admin/bookings',
        { ...direct, ...invalid },
        400,
      );
    }
    const directBookings = await Promise.all(
      Array.from({ length: 5 }, () =>
        route(
          admin,
          'POST',
          '/admin/bookings',
          { ...direct, groupSize: 3 },
          201,
        ),
      ),
    );
    assert.equal(
      new Set(
        [
          booking,
          autoLinked,
          ...directBookings.map(({ booking: item }) => item),
        ].map(({ bookingReference }) => bookingReference),
      ).size,
      7,
    );
    assert.match(booking.bookingReference, /^HC-\d{8}-[A-F0-9]{10}$/);
    const pending = directBookings[0].booking;
    assert.equal(pending.inquiryId, null);
    const pendingPath = '/admin/bookings/' + pending.id;

    await route(admin, 'PATCH', '/admin/packages/' + trek.id, {
      title: 'Updated name',
      startingPrice: '25000',
    });
    const bookingPath = '/admin/bookings/' + booking.id;
    const persisted = (await route(admin, 'GET', bookingPath)).booking;
    assert.equal(persisted.packageTitleSnapshot, samplePackage.title);
    assert.equal(persisted.totalAmount, '48000.125');
    assert.equal(
      (
        await route(
          admin,
          'GET',
          '/admin/bookings?source=REFERRAL&status=PENDING&startFrom=2032-05-02&startTo=2032-05-02&limit=2',
        )
      ).total,
      5,
    );

    const travelerRace = await Promise.allSettled([
      route(
        admin,
        'POST',
        bookingPath + '/travelers',
        { fullName: 'First Option', nationality: 'NP' },
        201,
      ),
      route(
        admin,
        'POST',
        bookingPath + '/travelers',
        { fullName: 'Second Option', nationality: 'GB' },
        201,
      ),
    ]);
    assert.equal(
      travelerRace.filter(({ status }) => status === 'fulfilled').length,
      1,
    );
    assert.equal(
      travelerRace.find(({ status }) => status === 'rejected').reason.actual,
      409,
    );
    const { traveler } = travelerRace.find(
      ({ status }) => status === 'fulfilled',
    ).value;
    const travelerPath = bookingPath + '/travelers/' + traveler.id;
    await route(guide, 'GET', bookingPath + '/travelers', undefined, 403);
    await route(technical, 'GET', bookingPath + '/travelers', undefined, 403);
    await route(visitor, 'GET', bookingPath + '/travelers', undefined, 401);
    await route(
      admin,
      'PATCH',
      pendingPath + '/travelers/' + traveler.id,
      { fullName: 'Wrong Booking' },
      404,
    );
    await route(
      admin,
      'PATCH',
      travelerPath,
      { passportNumber: 'unrequested-field' },
      400,
    );
    const travelerUpdated = await route(admin, 'PATCH', travelerPath, {
      dateOfBirth: '1998-05-02',
      dietaryRequirements: 'Vegetarian',
    });
    assert.equal(travelerUpdated.traveler.dateOfBirth, '1998-05-02');
    assert.equal(
      (await route(admin, 'GET', bookingPath + '/travelers')).travelers.length,
      1,
    );

    await route(
      admin,
      'POST',
      pendingPath + '/travelers',
      { fullName: 'Manifest One' },
      201,
    );
    await route(
      admin,
      'POST',
      pendingPath + '/travelers',
      { fullName: 'Manifest Two' },
      201,
    );
    await route(admin, 'PATCH', pendingPath, { groupSize: 1 }, 409);
    await route(admin, 'POST', pendingPath + '/confirm', {
      expectedUpdatedAt: '2000-01-01T00:00:00.000Z',
    }, 409);
    const latest = (await route(admin, 'GET', pendingPath)).booking;
    const confirmed = (await route(admin, 'POST', pendingPath + '/confirm', {expectedUpdatedAt: latest.updatedAt}))
      .booking;
    assert.equal(confirmed.status, 'CONFIRMED');
    assert.ok(confirmed.confirmedAt);
    assert.equal(
      (await route(admin, 'GET', pendingPath + '/travelers')).travelers.length,
      2,
    );
    await route(admin, 'PATCH', pendingPath, { totalAmount: '1' }, 409);
    await route(admin, 'PATCH', pendingPath, {
      specialRequests: 'Early arrival',
    });
    const extra = (
      await route(
        admin,
        'POST',
        pendingPath + '/travelers',
        { fullName: 'Manifest Three' },
        201,
      )
    ).traveler;
    await route(
      admin,
      'DELETE',
      pendingPath + '/travelers/' + extra.id,
      undefined,
      204,
    );
    await route(admin, 'POST', pendingPath + '/cancel', { reason: '  ' }, 400);
    const cancelled = (
      await route(admin, 'POST', pendingPath + '/cancel', {
        reason: 'Customer requested cancellation.',
      })
    ).booking;
    assert.equal(cancelled.status, 'CANCELLED');
    assert.equal(cancelled.confirmedAt, confirmed.confirmedAt);
    assert.ok(cancelled.cancelledAt);
    await route(admin, 'POST', pendingPath + '/confirm', {}, 409);
    await route(
      admin,
      'POST',
      pendingPath + '/travelers',
      { fullName: 'Late addition' },
      409,
    );
    await route(admin, 'PATCH', pendingPath, { notes: 'Late change' }, 409);
    assert.equal(
      (await route(admin, 'GET', pendingPath + '/travelers')).travelers.length,
      2,
    );

    const futureCompletion = '/admin/bookings/' + autoLinked.id;
    await route(admin, 'POST', futureCompletion + '/confirm', {});
    await db.booking.update({
      where: { id: autoLinked.id },
      data: { status: 'COMPLETED' },
    });
    await route(
      admin,
      'POST',
      futureCompletion + '/cancel',
      { reason: 'Too late.' },
      409,
    );
  } finally {
    await app.close();
    await db.$disconnect();
  }
});
