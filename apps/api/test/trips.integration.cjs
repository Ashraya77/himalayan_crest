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

const trips = '/admin/trips';
const dates = { startDate: '2032-06-01', endDate: '2032-06-02' };
const password = 'trip-testing-account-password';
const route = (client, method, path, data, status = 200, headers) =>
  client.request('/api/v1' + path, data, status, headers, method);

async function signInTemporary(client, email, temporaryPassword) {
  await client.call('/sign-in/email', { email, password: temporaryPassword });
  await client.call('/password/change', {
    currentPassword: temporaryPassword,
    newPassword: password,
  });
  await client.call('/sign-in/email', { email, password });
}

async function signInRoles(port, db, secret) {
  const root = browser(port);
  const email = 'trips-root@example.test';
  const totpSecret = randomBytes(24).toString('hex');
  const otp = createOTP(totpSecret);
  await bootstrapSuperAdmin(db, {
    email,
    fullName: 'Technical Admin',
    password,
    secret,
    totpSecret,
    totpCode: await otp.totp(),
  });
  await root.call('/sign-in/email', { email, password });
  await root.call('/two-factor/verify-totp', { code: await otp.totp() });
  const adminEmail = 'trips-admin@example.test';
  const temporary = await root.call(
    '/managed-accounts/create',
    { fullName: 'Trip Admin', email: adminEmail },
    201,
  );
  const setup = browser(port);
  await signInTemporary(setup, adminEmail, temporary.temporaryPassword);
  const { totpURI } = await setup.call('/two-factor/enable', { password });
  const adminOtp = otpFromUri(totpURI);
  await setup.call('/two-factor/verify-totp', { code: await adminOtp.totp() });
  await setup.call('/sign-out', {});
  const admin = browser(port);
  await admin.call('/sign-in/email', { email: adminEmail, password });
  await admin.call('/two-factor/verify-totp', { code: await adminOtp.totp() });
  return { root, admin };
}

async function oneWriteWins(requests) {
  const results = await Promise.allSettled(requests);
  assert.equal(
    results.filter((result) => result.status === 'fulfilled').length,
    1,
    JSON.stringify(results),
  );
  const failed = results.find((result) => result.status === 'rejected');
  assert.equal(failed.reason.actual, 409, failed.reason.stack);
}

test('trip and assignment API on MariaDB', async (t) => {
  const url = process.env.TRIPS_TEST_DATABASE_URL;
  assert.ok(
    url && new URL(url).pathname.endsWith('_test'),
    'Use a migrated disposable trips database.',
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
    assert.equal(await db.trip.count(), 0);
    await app.listen(0, '127.0.0.1');
    const port = app.getHttpServer().address().port;
    const visitor = browser(port);
    const { root, admin } = await signInRoles(port, db, secret);
    const adminRoute = (method, path, data, status, headers) =>
      route(admin, method, trips + path, data, status, headers);
    const destination = await db.destination.create({
      data: { name: 'Annapurna', slug: 'annapurna' },
    });
    const packageData = {
      destinationId: destination.id,
      summary: 'Two days in the foothills.',
      description: 'A walk through the foothills.',
      type: 'TREKKING',
      difficulty: 'EASY',
      durationDays: 2,
      startingPrice: '15000',
      currency: 'NPR',
      bestMonths: [],
      highlights: [],
      inclusions: [],
      exclusions: [],
      itinerary: {
        create: [
          {
            dayNumber: 1,
            title: 'Ascent',
            description: 'Climb to the lodge.',
            distanceKm: '7.250',
            meals: [],
          },
          {
            dayNumber: 2,
            title: 'Descent',
            description: 'Return to the trailhead.',
            meals: [],
          },
        ],
      },
    };
    const pkg = await db.trekPackage.create({
      data: { ...packageData, title: 'Ridge Trek', slug: 'ridge-trek' },
    });
    const otherPkg = await db.trekPackage.create({
      data: { ...packageData, title: 'Valley Trek', slug: 'valley-trek' },
    });
    const customer = await db.customer.create({
      data: { fullName: 'Trip Customer', email: 'customer@example.test' },
    });
    const tripBody = {
      packageId: pkg.id,
      title: 'June departure',
      type: 'GROUP',
      capacity: 4,
      ...dates,
      notes: 'Private trip notes',
    };
    const createTrip = async (data = {}) =>
      (await adminRoute('POST', '', { ...tripBody, ...data }, 201)).trip;
    const createBooking = async (data = {}, confirmed = true) => {
      const { booking } = await route(
        admin,
        'POST',
        '/admin/bookings',
        {
          customerId: customer.id,
          packageId: pkg.id,
          ...dates,
          groupSize: 1,
          totalAmount: '1000.125',
          currency: 'NPR',
          source: 'EMAIL',
          ...data,
        },
        201,
      );
      if (!confirmed) return booking;
      await route(admin, 'POST', '/admin/bookings/' + booking.id + '/confirm');
      return booking;
    };
    const attach = (trip, booking, status = 201) =>
      adminRoute(
        'POST',
        '/' + trip.id + '/bookings',
        { bookingId: booking.id },
        status,
      );
    const staffBody = {
      fullName: 'Staff Member',
      phone: '+9779800000000',
      type: 'GUIDE',
      employmentType: 'FREELANCE',
      licenseNumber: 'GT-42',
      licenseExpiresAt: '2099-06-02',
      dailyRate: '5000.25',
    };
    const createStaff = async (data = {}) =>
      (await route(admin, 'POST', '/staff', { ...staffBody, ...data }, 201))
        .staff;
    const linkGuide = async (staff, email) => {
      const { temporaryPassword } = await route(
        admin,
        'POST',
        '/staff/' + staff.id + '/guide-login',
        { email },
        201,
      );
      const client = browser(port);
      await signInTemporary(client, email, temporaryPassword);
      return client;
    };
    const assignmentBody = (staff, fields = {}) => ({
      staffMemberId: staff.id,
      role: 'LEAD_GUIDE',
      payableDays: 2,
      allowance: '150.50',
      notes: 'Private payroll planning',
      ...dates,
      ...fields,
    });
    const assign = (trip, staff, fields, status = 201) =>
      adminRoute(
        'POST',
        '/' + trip.id + '/assignments',
        assignmentBody(staff, fields),
        status,
      );
    let mainTrip,
      privateTrip,
      confirmedA,
      confirmedB,
      lead,
      leadLogin,
      leadAssignment,
      assistant,
      assistantLogin;

    await t.test(
      'authorization, validation, unique references and historical snapshot',
      async () => {
        const docs = await visitor.request('/api/docs-json', undefined, 200);
        assert.ok(docs.paths['/api/v1/admin/trips/{id}/eligible-staff'].get);
        assert.ok(docs.paths['/api/v1/guide/trips/{id}/manifest'].get);
        await route(visitor, 'GET', trips, undefined, 401);
        await route(visitor, 'GET', '/guide/assignments', undefined, 401);
        await route(root, 'GET', trips, undefined, 403);
        await route(root, 'POST', trips, tripBody, 403);
        await route(root, 'GET', '/guide/assignments', undefined, 403);
        await route(admin, 'GET', '/guide/assignments', undefined, 403);
        await adminRoute('POST', '', tripBody, 403, {
          origin: 'https://untrusted.example.test',
        });
        await adminRoute('POST', '', { ...tripBody, capacity: 0 }, 400);
        await adminRoute(
          'POST',
          '',
          { ...tripBody, endDate: '2032-05-31' },
          400,
        );
        await adminRoute(
          'POST',
          '',
          { ...tripBody, endDate: dates.startDate },
          400,
        );
        await adminRoute(
          'POST',
          '',
          { ...tripBody, packageId: randomUUID() },
          404,
        );
        const created = await Promise.all([
          createTrip(),
          createTrip({ type: 'PRIVATE' }),
          createTrip(),
        ]);
        assert.equal(new Set(created.map((trip) => trip.reference)).size, 3);
        [mainTrip, privateTrip] = created;
        assert.equal(mainTrip.status, 'PLANNED');
        assert.equal(mainTrip.itinerarySnapshot[0].title, 'Ascent');
        await db.itineraryDay.update({
          where: { packageId_dayNumber: { packageId: pkg.id, dayNumber: 1 } },
          data: { title: 'Catalog change' },
        });
        assert.equal(
          (await adminRoute('GET', '/' + mainTrip.id)).trip.itinerarySnapshot[0]
            .title,
          'Ascent',
        );
        const days = mainTrip.itinerarySnapshot.map((day) => ({
          ...day,
          title: 'Operations: ' + day.title,
        }));
        await adminRoute(
          'PATCH',
          '/' + mainTrip.id,
          { itinerarySnapshot: days.slice(1) },
          400,
        );
        await adminRoute(
          'PATCH',
          '/' + mainTrip.id,
          { status: 'IN_PROGRESS' },
          400,
        );
        assert.deepEqual(
          (
            await adminRoute('PATCH', '/' + mainTrip.id, {
              itinerarySnapshot: days,
            })
          ).trip.itinerarySnapshot,
          days,
        );
        assert.equal(
          (
            await db.itineraryDay.findUnique({
              where: {
                packageId_dayNumber: { packageId: pkg.id, dayNumber: 1 },
              },
            })
          ).title,
          'Catalog change',
        );
        const byReference = await adminRoute('GET', '?search=' + encodeURIComponent(privateTrip.reference));
        assert.deepEqual(byReference.trips.map(({ id }) => id), [privateTrip.id]);
        const listing = await adminRoute(
          'GET',
          '?type=PRIVATE&status=PLANNED&packageId=' +
            pkg.id +
            '&from=2032-06-02&limit=1',
        );
        assert.deepEqual(
          listing.trips.map(({ id }) => id),
          [privateTrip.id],
        );
      },
    );

    await t.test(
      'booking compatibility, private capacity and concurrent group capacity',
      async () => {
        confirmedA = await createBooking({ groupSize: 2 });
        confirmedB = await createBooking({
          currency: 'USD',
          totalAmount: '20.25',
        });
        const incompatiblePackage = await createBooking({
          packageId: otherPkg.id,
        });
        const incompatibleDates = await createBooking({
          endDate: '2032-06-03',
        });
        const pending = await createBooking({}, false);
        await attach(mainTrip, pending, 409);
        await attach(mainTrip, incompatiblePackage, 409);
        await attach(mainTrip, incompatibleDates, 409);
        const linked = (await attach(privateTrip, confirmedA)).booking;
        for (const key of [
          'startDate',
          'endDate',
          'totalAmount',
          'currency',
          'groupSize',
        ]) {
          assert.equal(linked[key], confirmedA[key]);
        }
        await attach(privateTrip, confirmedB, 409);
        await attach(mainTrip, confirmedA, 409);
        await adminRoute(
          'DELETE',
          '/' + privateTrip.id + '/bookings/' + confirmedA.id,
          undefined,
          204,
        );
        await attach(mainTrip, confirmedA);
        await attach(mainTrip, confirmedB);
        await adminRoute('PATCH', '/' + mainTrip.id, { capacity: 2 }, 409);
        const details = await adminRoute('GET', '/' + mainTrip.id);
        assert.equal(details.totalBookedTravelers, 3);
        assert.equal(details.remainingCapacity, 1);
        assert.deepEqual(details.agreedBookingTotals, [
          { currency: 'NPR', totalAmount: '1000.125' },
          { currency: 'USD', totalAmount: '20.25' },
        ]);
        assert.equal(
          (await adminRoute('GET', '/' + mainTrip.id + '/bookings')).bookings
            .length,
          2,
        );
        const capacityTrip = await createTrip({ capacity: 2 });
        const candidates = [
          await createBooking({ groupSize: 2 }),
          await createBooking({ groupSize: 2 }),
        ];
        await oneWriteWins(
          candidates.map((booking) => attach(capacityTrip, booking)),
        );
        assert.equal(
          (await adminRoute('GET', '/' + capacityTrip.id)).totalBookedTravelers,
          2,
        );
        const contender = await createBooking();
        const competingTrips = [await createTrip(), await createTrip()];
        await oneWriteWins(
          competingTrips.map((trip) => attach(trip, contender)),
        );
      },
    );

    await t.test(
      'staff compatibility, credentials, inclusive overlaps and concurrent scheduling',
      async () => {
        lead = await createStaff({ fullName: 'Lead Guide' });
        assistant = await createStaff({
          type: 'ASSISTANT_GUIDE',
          fullName: 'Assistant Guide',
        });
        const porter = await createStaff({ type: 'PORTER' });
        const inactive = await createStaff();
        const unlicensed = await createStaff({ licenseNumber: null });
        const expired = await createStaff({ licenseExpiresAt: '2032-06-01' });
        await route(admin, 'PATCH', '/staff/' + inactive.id + '/status', {
          isActive: false,
        });
        await adminRoute(
          'POST',
          '/' + mainTrip.id + '/confirm',
          undefined,
          409,
        );
        for (const staff of [assistant, inactive, unlicensed, expired, porter])
          await assign(mainTrip, staff, {}, 409);
        await assign(mainTrip, lead, { startDate: dates.endDate }, 400);
        await assign(mainTrip, lead, { dailyRate: '-1' }, 400);
        await assign(mainTrip, lead, { payableDays: 0 }, 400);
        await assign(mainTrip, lead, { allowance: '-10' }, 400);
        const eligible = await adminRoute(
          'GET',
          '/' + mainTrip.id + '/eligible-staff?role=LEAD_GUIDE',
        );
        assert.deepEqual(
          eligible.staff.map(({ id }) => id),
          [lead.id],
        );
        const { assignment } = await assign(mainTrip, lead);
        leadAssignment = assignment;
        await assign(mainTrip, lead, { role: 'ASSISTANT_GUIDE' }, 409);
        await assign(mainTrip, await createStaff(), {}, 409);
        await assign(privateTrip, lead, {}, 409);
        await route(
          admin,
          'POST',
          '/staff/' + lead.id + '/availability',
          { startDate: dates.endDate, endDate: '2032-06-05' },
          409,
        );
        await route(
          admin,
          'POST',
          '/staff/' + porter.id + '/availability',
          { startDate: dates.endDate, endDate: '2032-06-05' },
          201,
        );
        await assign(mainTrip, porter, { role: 'PORTER' }, 409);
        await route(admin, 'PATCH', '/staff/' + lead.id, { dailyRate: '9999' });
        const roster = await adminRoute(
          'GET',
          '/' + mainTrip.id + '/assignments',
        );
        assert.equal(roster.assignments[0].dailyRate, '5000.25');
        assert.equal(
          (await adminRoute('GET', '/' + mainTrip.id))
            .agreedStaffCompensationNpr,
          '10151',
        );
        const contender = await createStaff({
          type: 'PORTER',
          dailyRate: null,
        });
        await assign(mainTrip, contender, { role: 'PORTER' }, 400);
        const raceTrips = [await createTrip(), await createTrip()];
        await oneWriteWins(
          raceTrips.map((trip) =>
            assign(trip, contender, { role: 'PORTER', dailyRate: '3000.50' }),
          ),
        );
        const another = await createStaff({ type: 'OTHER' });
        await oneWriteWins([
          assign(privateTrip, another, { role: 'OTHER' }),
          route(
            admin,
            'POST',
            '/staff/' + another.id + '/availability',
            dates,
            201,
          ),
        ]);
        assert.equal(
          (await adminRoute('GET', '?staffMemberId=' + lead.id)).total,
          1,
        );
      },
    );

    await t.test(
      'lifecycle checks, guide ownership, response restrictions and completion',
      async () => {
        leadLogin = await linkGuide(lead, 'trips-lead@example.test');
        assistantLogin = await linkGuide(
          assistant,
          'trips-assistant@example.test',
        );
        const guideRoute = (client, method, path, data, status, headers) =>
          route(client, method, '/guide' + path, data, status, headers);
        const id = '/' + mainTrip.id;
        const mine = '/assignments/' + leadAssignment.id;
        await route(leadLogin, 'GET', trips, undefined, 403);
        await guideRoute(assistantLogin, 'GET', '/trips' + id, undefined, 404);
        await guideRoute(
          assistantLogin,
          'GET',
          mine + '/compensation',
          undefined,
          404,
        );
        await guideRoute(
          assistantLogin,
          'POST',
          mine + '/accept',
          undefined,
          404,
        );
        await guideRoute(leadLogin, 'POST', mine + '/accept', undefined, 403, {
          origin: 'https://untrusted.example.test',
        });
        await guideRoute(leadLogin, 'POST', mine + '/accept');
        const assignmentList = await guideRoute(
          leadLogin,
          'GET',
          '/assignments?period=upcoming',
        );
        assert.equal(assignmentList.total, 1);
        assert.equal(
          assignmentList.assignments[0].compensation.agreedTotal,
          '10151',
        );
        assert.equal(
          Object.hasOwn(assignmentList.assignments[0], 'notes'),
          false,
        );
        const guideTrip = await guideRoute(leadLogin, 'GET', '/trips' + id);
        assert.deepEqual(Object.keys(guideTrip.trip).sort(), [
          'endDate',
          'id',
          'reference',
          'startDate',
          'status',
          'title',
        ]);
        assert.ok(
          (
            await guideRoute(leadLogin, 'GET', '/trips' + id + '/itinerary')
          ).itinerarySnapshot[0].title.startsWith('Operations: '),
        );
        await guideRoute(
          leadLogin,
          'GET',
          '/trips' + id + '/manifest',
          undefined,
          404,
        );
        await adminRoute('POST', id + '/start', undefined, 409);
        await adminRoute('POST', id + '/complete', undefined, 409);
        await route(admin, 'PATCH', '/staff/' + lead.id, {
          licenseExpiresAt: '2032-06-01',
        });
        assert.match(
          (await adminRoute('GET', id + '/assignments')).assignments[0]
            .credentialIssue,
          /license/,
        );
        await adminRoute('POST', id + '/confirm', undefined, 409);
        await route(admin, 'PATCH', '/staff/' + lead.id, {
          licenseExpiresAt: '2099-06-02',
        });
        assert.equal(
          (await adminRoute('POST', id + '/confirm')).trip.status,
          'CONFIRMED',
        );
        await adminRoute('PATCH', id, { capacity: 10 }, 409);
        await adminRoute('PATCH', id, { notes: 'Draft operational notes' });
        await adminRoute('POST', id + '/start', undefined, 409);
        for (const booking of [confirmedA, confirmedB]) {
          for (let i = 0; i < booking.groupSize; i++) {
            await route(
              admin,
              'POST',
              '/admin/bookings/' + booking.id + '/travelers',
              {
                fullName: 'Traveler ' + i,
                email: 'private@example.test',
                dateOfBirth: '1990-01-01',
                phone: '+9779800000012',
                nationality: 'NP',
                dietaryRequirements: 'Vegetarian',
                specialRequirements: 'Step-free access',
                emergencyContactName: 'Emergency Contact',
                emergencyContactPhone: '+9779800000013',
              },
              201,
            );
          }
        }
        const manifest = await guideRoute(
          leadLogin,
          'GET',
          '/trips' + id + '/manifest',
        );
        assert.equal(manifest.travelers.length, 3);
        assert.deepEqual(Object.keys(manifest.travelers[0]).sort(), [
          'dietaryRequirements',
          'emergencyContactName',
          'emergencyContactPhone',
          'fullName',
          'specialRequirements',
        ]);
        assert.equal(leadLogin.headers()['cache-control'], 'no-store');
        assert.equal(
          (await adminRoute('GET', id + '/manifest')).bookings.length,
          2,
        );
        await route(admin, 'PATCH', '/staff/' + lead.id, {
          licenseNumber: null,
        });
        await adminRoute('POST', id + '/start', undefined, 409);
        await route(admin, 'PATCH', '/staff/' + lead.id, {
          licenseNumber: 'GT-42',
        });
        const assistantAssignment = (
          await assign(mainTrip, assistant, { role: 'ASSISTANT_GUIDE' })
        ).assignment;
        await guideRoute(
          assistantLogin,
          'GET',
          '/trips' + id + '/manifest',
          undefined,
          404,
        );
        await guideRoute(
          assistantLogin,
          'POST',
          '/assignments/' + assistantAssignment.id + '/accept',
        );
        const updated = await adminRoute(
          'PATCH',
          id + '/assignments/' + assistantAssignment.id,
          { dailyRate: '6000' },
        );
        assert.equal(updated.assignment.status, 'ASSIGNED');
        await guideRoute(
          assistantLogin,
          'GET',
          '/trips' + id + '/manifest',
          undefined,
          404,
        );
        assert.equal(
          (await adminRoute('POST', id + '/start')).trip.status,
          'IN_PROGRESS',
        );
        await route(
          admin,
          'POST',
          '/admin/bookings/' + confirmedA.id + '/cancel',
          { reason: 'No' },
          409,
        );
        await adminRoute(
          'DELETE',
          id + '/bookings/' + confirmedB.id,
          undefined,
          409,
        );
        await adminRoute('POST', id + '/cancel', { reason: 'No' }, 409);
        assert.equal(
          (await adminRoute('POST', id + '/complete')).trip.status,
          'COMPLETED',
        );
        assert.equal(
          await db.booking.count({
            where: { tripId: mainTrip.id, status: 'COMPLETED' },
          }),
          2,
        );
        assert.equal(
          await db.staffAssignment.count({
            where: { tripId: mainTrip.id, status: 'COMPLETED' },
          }),
          2,
        );
        await guideRoute(
          leadLogin,
          'GET',
          '/trips' + id + '/manifest',
          undefined,
          404,
        );
        await guideRoute(leadLogin, 'GET', '/trips' + id + '/itinerary');
        assert.equal(
          (await guideRoute(leadLogin, 'GET', '/assignments?period=historical'))
            .total,
          1,
        );
      },
    );

    await t.test(
      'assignment cancellation and trip cancellation release staff and preserve reservations',
      async () => {
        const cancelledTrip = await createTrip();
        const destinationTrip = await createTrip();
        const spareLead = await createStaff();
        const spares = await createStaff({ type: 'OTHER' });
        const booking = await createBooking();
        await attach(cancelledTrip, booking);
        await assign(cancelledTrip, spareLead);
        const cancelledGuideAssignment = (
          await assign(cancelledTrip, assistant, { role: 'ASSISTANT_GUIDE' })
        ).assignment;
        const helper = (await assign(cancelledTrip, spares, { role: 'OTHER' }))
          .assignment;
        await adminRoute(
          'POST',
          '/' + cancelledTrip.id + '/assignments/' + helper.id + '/cancel',
        );
        await route(
          admin,
          'POST',
          '/staff/' + spares.id + '/availability',
          dates,
          201,
        );
        await adminRoute('POST', '/' + cancelledTrip.id + '/confirm');
        const result = await adminRoute(
          'POST',
          '/' + cancelledTrip.id + '/cancel',
          { reason: 'Trail closure' },
        );
        assert.equal(result.trip.status, 'CANCELLED');
        assert.equal(result.trip.cancellationReason, 'Trail closure');
        assert.equal(
          await db.staffAssignment.count({
            where: { tripId: cancelledTrip.id, status: 'CANCELLED' },
          }),
          3,
        );
        await route(
          assistantLogin,
          'GET',
          '/guide/trips/' + cancelledTrip.id + '/itinerary',
          undefined,
          404,
        );
        await route(
          assistantLogin,
          'GET',
          '/guide/trips/' + cancelledTrip.id + '/manifest',
          undefined,
          404,
        );
        const { compensation } = await route(
          assistantLogin,
          'GET',
          '/guide/assignments/' + cancelledGuideAssignment.id + '/compensation',
        );
        assert.equal(compensation.currency, 'NPR');
        await route(
          admin,
          'POST',
          '/staff/' + spareLead.id + '/availability',
          dates,
          201,
        );
        assert.equal(
          (await db.booking.findUnique({ where: { id: booking.id } })).status,
          'CONFIRMED',
        );
        await attach(destinationTrip, booking, 409);
        await adminRoute(
          'DELETE',
          '/' + cancelledTrip.id + '/bookings/' + booking.id,
          undefined,
          204,
        );
        await attach(destinationTrip, booking);
        await adminRoute('PATCH', '/' + cancelledTrip.id, { notes: 'No' }, 409);
        await route(admin, 'PATCH', '/staff/' + lead.id + '/status', {
          isActive: false,
        });
        await route(leadLogin, 'GET', '/guide/assignments', undefined, 401);
      },
    );
  } finally {
    await app.close();
    await db.$disconnect();
  }
});
