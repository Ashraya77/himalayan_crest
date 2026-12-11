const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { test } = require('node:test');
const { createOTP } = require('@better-auth/utils/otp');
const {
  browser,
  origin,
  otpFromUri,
  webOrigin,
} = require('./auth-http-client.cjs');
const {
  bootstrapSuperAdmin,
} = require('../dist/src/auth/cli/bootstrap-super-admin.js');
const {
  createDatabase,
} = require('../dist/src/auth/providers/auth-database.provider.js');
const { createApp } = require('../dist/src/main.js');

const password = 'phase-seven-test-password';
const today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kathmandu',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format();
const startDate = new Date(today + 'T00:00:00.000Z');
const shift = (days) => new Date(startDate.valueOf() + days * 86_400_000);
const endDate = shift(1);
const tomorrow = endDate.toISOString().slice(0, 10);
const yesterday = shift(-1).toISOString().slice(0, 10);
const route = (client, method, path, body, status = 200, headers) =>
  client.request('/api/v1' + path, body, status, headers, method);

async function signInTemporary(client, email, temporaryPassword) {
  await client.call('/sign-in/email', { email, password: temporaryPassword });
  await client.call('/password/change', {
    currentPassword: temporaryPassword,
    newPassword: password,
  });
  await client.call('/sign-in/email', { email, password });
}

async function fixtures(db, port, secret) {
  const technical = browser(port);
  const rootEmail = 'operations-root@example.test';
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
  const email = 'operations-admin@example.test';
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
    const guideEmail = 'ops-' + label + '@example.test';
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
        licenseExpiresAt: shift(45),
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

async function createDeparture(db, pkg, customer, label) {
  const trip = await db.trip.create({
    data: {
      title: 'Departure ' + label,
      reference: 'OPS-' + label,
      packageId: pkg.id,
      type: 'GROUP',
      status: 'CONFIRMED',
      startDate,
      endDate,
      capacity: 5,
      notes: 'Private trip notes',
      itinerarySnapshot: [
        {
          dayNumber: 1,
          title: 'Ascent',
          description: 'Walk to the lodge.',
          meals: [],
        },
        {
          dayNumber: 2,
          title: 'Descent',
          description: 'Walk to the trailhead.',
          meals: [],
        },
      ],
    },
  });
  const booking = await db.booking.create({
    data: {
      bookingReference: 'BOOK-' + label,
      packageId: pkg.id,
      customerId: customer.id,
      tripId: trip.id,
      packageTitleSnapshot: pkg.title,
      startDate,
      endDate,
      groupSize: 1,
      totalAmount: '99999',
      currency: 'NPR',
      status: 'CONFIRMED',
      confirmedAt: startDate,
      source: 'EMAIL',
    },
  });
  return { trip, booking };
}

function assign(db, tripId, person, role, dailyRate) {
  return db.staffAssignment.create({
    data: {
      tripId,
      staffMemberId: person.staff.id,
      role,
      startDate,
      endDate,
      dailyRate,
      allowance: '0',
      payableDays: 2,
      status: 'ACCEPTED',
    },
  });
}

function addTraveler(admin, booking) {
  return route(
    admin,
    'POST',
    '/admin/bookings/' + booking.id + '/travelers',
    {
      fullName: 'Fixture Traveler',
      email: 'private@example.test',
      phone: '+9779800000444',
      dateOfBirth: '1991-01-01',
      dietaryRequirements: 'Vegetarian',
      specialRequirements: 'Step-free access',
      emergencyContactName: 'Emergency Contact',
      emergencyContactPhone: '+9779800000002',
    },
    201,
  );
}

test('trip operations HTTP flows on MariaDB', async (t) => {
  const url = process.env.OPERATIONS_TEST_DATABASE_URL;
  assert.ok(
    url && new URL(url).pathname.endsWith('_test'),
    'Use a migrated disposable operations schema.',
  );
  const secret = randomBytes(32).toString('hex');
  Object.assign(process.env, {
    DATABASE_URL: url,
    BETTER_AUTH_SECRET: secret,
    BETTER_AUTH_URL: origin,
    BETTER_AUTH_TRUSTED_ORIGINS: webOrigin,
    NODE_ENV: 'test',
  });
  const db = createDatabase(url);
  const app = await createApp();
  try {
    assert.equal(await db.user.count(), 0);
    assert.equal(await db.tripTask.count(), 0);
    await app.listen(0, '127.0.0.1');
    const port = app.getHttpServer().address().port;
    const visitor = browser(port);
    const {
      technical,
      admin,
      guides: [lead, assistant, outsider],
    } = await fixtures(db, port, secret);
    const destination = await db.destination.create({
      data: { name: 'Annapurna', slug: 'annapurna' },
    });
    const pkg = await db.trekPackage.create({
      data: {
        destinationId: destination.id,
        title: 'Ridge Trek',
        slug: 'ridge-trek',
        summary: 'Ridge trek.',
        description: 'Ridge trek.',
        type: 'TREKKING',
        difficulty: 'EASY',
        durationDays: 2,
        startingPrice: '12000',
        currency: 'NPR',
        bestMonths: [],
        highlights: [],
        inclusions: [],
        exclusions: [],
      },
    });
    const customer = await db.customer.create({
      data: { fullName: 'Fixture Customer', email: 'customer@example.test' },
    });
    const { trip, booking } = await createDeparture(db, pkg, customer, 'MAIN');
    const other = await createDeparture(db, pkg, customer, 'OTHER');
    const assignment = await assign(db, trip.id, lead, 'LEAD_GUIDE', '2500');
    const assistantAssignment = await assign(
      db,
      trip.id,
      assistant,
      'ASSISTANT_GUIDE',
      '9876.54',
    );
    const otherAssignment = await assign(
      db,
      other.trip.id,
      outsider,
      'LEAD_GUIDE',
      '1200',
    );
    const { traveler: otherTraveler } = await addTraveler(admin, other.booking);
    const adminPrefix = '/admin/operations';
    const guidePrefix = '/guide/operations';
    const tripPath = '/trips/' + trip.id;
    const adminOps = (method, path, body, status, headers) =>
      route(admin, method, adminPrefix + path, body, status, headers);
    const guideOps = (person, method, path, body, status, headers) =>
      route(person.client, method, guidePrefix + path, body, status, headers);
    const readiness = () => adminOps('GET', tripPath + '/readiness');
    const start = (id, status) =>
      route(admin, 'POST', '/admin/trips/' + id + '/start', undefined, status);
    const createTask = (body, status = 201) =>
      adminOps('POST', tripPath + '/tasks', body, status);
    const permit = (body, status = 201) =>
      adminOps('POST', tripPath + '/permits', body, status);
    const changePermit = (id, body, status) =>
      adminOps('PATCH', tripPath + '/permits/' + id, body, status);
    const issueDetails = {
      status: 'ISSUED',
      permitNumber: 'PERMIT-42',
      issuingAuthority: 'Fixture Authority',
      issuedAt: today,
      validFrom: today,
      validUntil: tomorrow,
    };
    let defaults, requiredTask, traveler, personalPermit, leadIncident;

    await t.test(
      'role checks, checklist idempotency and required work',
      async () => {
        const docs = await visitor.request('/api/docs-json', undefined, 200);
        assert.ok(
          docs.paths['/api/v1/admin/operations/trips/{tripId}/readiness'].get,
        );
        assert.ok(
          docs.paths['/api/v1/guide/operations/trips/{tripId}/overview'].get,
        );
        for (const [path, person, status] of [
          [adminPrefix + tripPath + '/readiness', visitor, 401],
          [adminPrefix + tripPath + '/readiness', technical, 403],
          [adminPrefix + tripPath + '/readiness', lead.client, 403],
          [guidePrefix + tripPath + '/overview', technical, 403],
          [guidePrefix + tripPath + '/overview', admin, 403],
          [guidePrefix + tripPath + '/overview', outsider.client, 404],
        ])
          await route(person, 'GET', path, undefined, status);
        await adminOps(
          'POST',
          tripPath + '/checklist/initialize',
          undefined,
          403,
          { origin: 'https://untrusted.example.test' },
        );
        const created = await Promise.all([
          adminOps('POST', tripPath + '/checklist/initialize'),
          adminOps('POST', tripPath + '/checklist/initialize'),
        ]);
        assert.deepEqual(
          created.map((row) => row.created).sort((a, b) => a - b),
          [0, 10],
        );
        defaults = created[0].tasks;
        assert.equal(defaults.length, 10);
        assert.deepEqual(
          created[1].tasks.map(({ id }) => id),
          defaults.map(({ id }) => id),
        );
        const summary = await readiness();
        assert.equal(summary.ready, false);
        assert.deepEqual(summary.travelerIssues, [
          { bookingId: booking.id, expected: 1, complete: 0 },
        ]);
        assert.ok(
          summary.incompleteRequiredTasks.some(
            (row) => row.title === 'Verify traveler information',
          ),
        );
        await start(trip.id, 409);
        const adminTask = await createTask(
          {
            title: 'Confirm supplier instructions',
            category: 'OTHER',
            assignedStaffAssignmentId: otherAssignment.id,
          },
          409,
        );
        assert.equal(adminTask.statusCode, 409);
        requiredTask = (
          await createTask({
            title: 'Collect trail maps',
            description: 'From the visitor center.',
            category: 'EQUIPMENT',
            assignedStaffAssignmentId: assignment.id,
            dueDate: today,
          })
        ).task;
        await guideOps(
          assistant,
          'POST',
          tripPath + '/tasks/' + requiredTask.id + '/complete',
          undefined,
          404,
        );
        await guideOps(outsider, 'GET', tripPath + '/tasks', undefined, 404);
        const ownList = await guideOps(lead, 'GET', tripPath + '/tasks');
        assert.equal(
          ownList.tasks.find((row) => row.id === requiredTask.id).description,
          'From the visitor center.',
        );
        assert.equal(
          ownList.tasks.some((row) => row.category === 'FINANCE'),
          false,
        );
        const done = (
          await guideOps(
            lead,
            'POST',
            tripPath + '/tasks/' + requiredTask.id + '/complete',
          )
        ).task;
        assert.equal(done.status, 'COMPLETED');
        assert.equal(Object.hasOwn(done, 'completedById'), false);
        assert.equal(
          (await db.tripTask.findUnique({ where: { id: requiredTask.id } }))
            .completedById,
          lead.userId,
        );
        await adminOps(
          'PATCH',
          tripPath + '/tasks/' + requiredTask.id,
          { title: 'Edited' },
          409,
        );
        await adminOps(
          'POST',
          tripPath + '/tasks/' + requiredTask.id + '/reopen',
        );
        await adminOps('PATCH', tripPath + '/tasks/' + requiredTask.id, {
          title: 'Collect printed trail maps',
        });
        await adminOps(
          'POST',
          tripPath + '/tasks/' + requiredTask.id + '/complete',
        );
        await adminOps(
          'POST',
          tripPath +
            '/tasks/' +
            defaults.find((row) => row.templateKey === 'travelers').id +
            '/complete',
          undefined,
          409,
        );
        for (const row of defaults.filter(
          (row) => row.isRequired && !row.managedByRecords,
        )) {
          if (row.templateKey === 'accommodation') {
            await adminOps(
              'POST',
              tripPath + '/tasks/' + row.id + '/not-applicable',
              { reason: 'Local party uses its own lodging.' },
            );
          } else {
            await adminOps('POST', tripPath + '/tasks/' + row.id + '/complete');
          }
        }
        ({ traveler } = await addTraveler(admin, booking));
        assert.equal((await readiness()).ready, true);
      },
    );

    await t.test(
      'permit coverage, ownership, expiry, reference privacy and departure gates',
      async () => {
        await permit(
          { name: 'Wrong departure permit', travelerId: otherTraveler.id },
          404,
        );
        await permit(
          {
            name: 'Invalid date order',
            validFrom: tomorrow,
            validUntil: today,
          },
          400,
        );
        await permit(
          {
            name: 'Missing issuance details',
            status: 'ISSUED',
            validFrom: today,
            validUntil: tomorrow,
          },
          400,
        );
        personalPermit = (
          await permit({
            name: 'Route permit',
            travelerId: traveler.id,
            notes: 'Private permit notes',
            documentReference: 'secret-internal-reference',
          })
        ).permit;
        await route(
          admin,
          'DELETE',
          '/admin/bookings/' + booking.id + '/travelers/' + traveler.id,
          undefined,
          409,
        );
        await route(
          admin,
          'DELETE',
          '/admin/trips/' + trip.id + '/bookings/' + booking.id,
          undefined,
          409,
        );
        const group = (await permit({ name: 'Group checkpoint clearance' }))
          .permit;
        let result = await readiness();
        assert.equal(result.ready, false);
        assert.ok(
          result.permitIssues.every((row) => row.issue === 'NOT_ISSUED'),
        );
        assert.ok(
          result.incompleteRequiredTasks.some(
            (row) => row.title === 'Verify required permits',
          ),
        );
        assert.equal(
          result.financeAdvisories.bookingsWithOutstandingBalance,
          1,
        );
        await changePermit(group.id, { status: 'EXPIRED' }, 409);
        await changePermit(group.id, { status: 'PROCESSING' });
        await changePermit(group.id, { status: 'NOT_REQUIRED' });
        await changePermit(personalPermit.id, {
          ...issueDetails,
          issuedAt: yesterday,
          validFrom: yesterday,
          validUntil: yesterday,
        });
        assert.equal((await readiness()).permitIssues[0].issue, 'EXPIRED');
        await changePermit(personalPermit.id, { status: 'EXPIRED' });
        await changePermit(personalPermit.id, {
          ...issueDetails,
          validUntil: today,
        });
        assert.equal(
          (await readiness()).permitIssues[0].issue,
          'DOES_NOT_COVER_TRIP',
        );
        await start(trip.id, 409);
        const good = await changePermit(personalPermit.id, {
          validUntil: tomorrow,
        });
        assert.equal(good.permit.issue, null);
        await guideOps(outsider, 'GET', tripPath + '/permits', undefined, 404);
        const permitted = await guideOps(lead, 'GET', tripPath + '/permits');
        const own = permitted.permits.find(
          (item) => item.id === personalPermit.id,
        );
        assert.equal(own.travelerName, 'Fixture Traveler');
        assert.equal(own.permitNumber, 'PERMIT-42');
        assert.equal(Object.hasOwn(own, 'documentReference'), false);
        assert.equal(Object.hasOwn(own, 'notes'), false);
        await route(admin, 'PATCH', '/staff/' + lead.staff.id, {
          licenseExpiresAt: today,
        });
        assert.match((await readiness()).staffIssues[0].message, /license/i);
        await start(trip.id, 409);
        await route(admin, 'PATCH', '/staff/' + lead.staff.id, {
          licenseExpiresAt: '2099-01-01',
        });
        result = await readiness();
        assert.equal(result.ready, true);
        assert.equal(result.incompleteRequiredTasks.length, 0);
        assert.equal(
          result.financeAdvisories.bookingsWithOutstandingBalance,
          1,
        );
      },
    );

    await t.test(
      'trip-start and required checklist writes serialize on the trip',
      async () => {
        const outcomes = await Promise.allSettled([
          adminOps(
            'POST',
            '/trips/' + other.trip.id + '/tasks',
            { title: 'Concurrent requirement', category: 'OTHER' },
            201,
          ),
          start(other.trip.id),
        ]);
        assert.equal(
          outcomes.filter(({ status }) => status === 'fulfilled').length,
          1,
          outcomes.map((x) => x.reason?.stack ?? 'ok').join('\n'),
        );
        assert.equal(
          outcomes.find(({ status }) => status === 'rejected').reason.actual,
          409,
        );
        const state = await db.trip.findUnique({
          where: { id: other.trip.id },
        });
        if (outcomes[0].status === 'fulfilled') {
          assert.equal(state.status, 'CONFIRMED');
          const task = outcomes[0].value.task;
          await adminOps(
            'POST',
            '/trips/' + other.trip.id + '/tasks/' + task.id + '/complete',
          );
          await start(other.trip.id);
        } else {
          assert.equal(state.status, 'IN_PROGRESS');
          assert.equal(
            await db.tripTask.count({ where: { tripId: other.trip.id } }),
            0,
          );
        }
        const before = {
          staffAssignmentId: assignment.id,
          title: 'Early update',
          message: 'Briefed the travelers.',
          status: 'ON_TRACK',
        };
        await guideOps(lead, 'POST', tripPath + '/updates', before, 409);
        assert.equal((await start(trip.id)).trip.status, 'IN_PROGRESS');
        await adminOps(
          'POST',
          tripPath + '/tasks',
          { title: 'Too late', category: 'SAFETY' },
          409,
        );
        await changePermit(personalPermit.id, { travelerId: null }, 409);
      },
    );

    await t.test(
      'guide updates are owned, append-only and independent from trip status',
      async () => {
        const body = {
          staffAssignmentId: assignment.id,
          title: 'Trail report',
          message: 'The ascent took longer than planned.',
          status: 'DELAYED',
          dayNumber: 1,
          location: 'Trail lodge',
        };
        await guideOps(outsider, 'POST', tripPath + '/updates', body, 404);
        await guideOps(assistant, 'POST', tripPath + '/updates', body, 404);
        await guideOps(
          lead,
          'POST',
          tripPath + '/updates',
          { ...body, dayNumber: 0 },
          400,
        );
        await guideOps(
          lead,
          'POST',
          tripPath + '/updates',
          { ...body, dayNumber: 3 },
          400,
        );
        const { update } = await guideOps(
          lead,
          'POST',
          tripPath + '/updates',
          body,
          201,
        );
        await guideOps(
          assistant,
          'POST',
          tripPath + '/updates',
          {
            ...body,
            staffAssignmentId: assistantAssignment.id,
            correctsUpdateId: update.id,
          },
          404,
        );
        const correction = (
          await guideOps(
            lead,
            'POST',
            tripPath + '/updates',
            {
              ...body,
              correctsUpdateId: update.id,
              status: 'COMPLETED',
              message: 'We completed the reported stage.',
            },
            201,
          )
        ).update;
        assert.equal(correction.correctsUpdateId, update.id);
        assert.equal(
          (await guideOps(assistant, 'GET', tripPath + '/updates')).total,
          0,
        );
        assert.equal(
          (await guideOps(lead, 'GET', tripPath + '/updates')).total,
          2,
        );
        assert.equal((await adminOps('GET', tripPath + '/updates')).total, 2);
        const tripView = await route(admin, 'GET', '/admin/trips/' + trip.id);
        assert.equal(tripView.trip.status, 'IN_PROGRESS');
        assert.equal(tripView.trip.itinerarySnapshot[0].title, 'Ascent');
      },
    );

    await t.test(
      'incidents, guide overview redaction, and historical access',
      async () => {
        const body = {
          staffAssignmentId: assignment.id,
          category: 'WEATHER',
          severity: 'HIGH',
          title: 'Heavy rain',
          description: 'Paused travel until conditions improved.',
          occurredAt: new Date(Date.now() - 5000).toISOString(),
        };
        await guideOps(outsider, 'POST', tripPath + '/incidents', body, 404);
        await guideOps(
          lead,
          'POST',
          tripPath + '/incidents',
          {
            ...body,
            occurredAt: new Date(Date.now() + 3600_000).toISOString(),
          },
          400,
        );
        leadIncident = (
          await guideOps(lead, 'POST', tripPath + '/incidents', body, 201)
        ).incident;
        const medical = (
          await adminOps(
            'POST',
            tripPath + '/incidents',
            {
              category: 'MEDICAL',
              severity: 'CRITICAL',
              title: 'Private patient identity',
              description: 'Private clinical details',
              occurredAt: body.occurredAt,
              location: 'Private patient location',
            },
            201,
          )
        ).incident;
        assert.equal(medical.isCritical, true);
        const filtered = await adminOps(
          'GET',
          '/incidents?severity=CRITICAL&status=OPEN&category=MEDICAL&tripId=' +
            trip.id,
        );
        assert.deepEqual(
          filtered.incidents.map((row) => row.id),
          [medical.id],
        );
        await guideOps(
          assistant,
          'GET',
          '/incidents/' + leadIncident.id,
          undefined,
          404,
        );
        await guideOps(lead, 'GET', '/incidents/' + medical.id, undefined, 404);
        await route(
          lead.client,
          'POST',
          adminPrefix + '/incidents/' + leadIncident.id + '/resolve',
          { reason: 'Forbidden' },
          403,
        );
        const guide = await guideOps(lead, 'GET', tripPath + '/overview');
        assert.equal(lead.client.headers()['cache-control'], 'no-store');
        assert.equal(guide.travelerManifest.length, 1);
        assert.deepEqual(Object.keys(guide.travelerManifest[0]).sort(), [
          'dietaryRequirements',
          'fullName',
          'specialRequirements',
        ]);
        assert.equal(
          guide.emergencyContacts.travelers[0].phone,
          '+9779800000002',
        );
        assert.equal(guide.finance.compensation.agreedNpr, '5000');
        assert.equal(guide.permitReadiness.ready, true);
        assert.equal(guide.updates.length, 2);
        assert.equal(guide.safetyAlerts[0].severity, 'CRITICAL');
        assert.deepEqual(Object.keys(guide.safetyAlerts[0]).sort(), [
          'category',
          'occurredAt',
          'severity',
          'status',
        ]);
        for (const forbidden of [
          'Private trip notes',
          'Private staff notes',
          'Private patient identity',
          'Private clinical details',
          'Private patient location',
          'Private permit notes',
          'secret-internal-reference',
          'private@example.test',
          '99999',
          '9876.54',
          '9800000999',
        ])
          assert.equal(
            JSON.stringify(guide).includes(forbidden),
            false,
            forbidden,
          );
        const resolved = await adminOps(
          'POST',
          '/incidents/' + leadIncident.id + '/resolve',
          { reason: 'Private resolution notes' },
        );
        assert.equal(resolved.incident.status, 'RESOLVED');
        assert.ok(resolved.incident.resolvedById);
        assert.equal(
          (await guideOps(lead, 'GET', '/incidents/' + leadIncident.id))
            .incident.resolutionNotes,
          undefined,
        );
        await adminOps(
          'POST',
          '/incidents/' + leadIncident.id + '/resolve',
          { reason: 'Second resolve' },
          409,
        );
        await route(admin, 'POST', '/admin/trips/' + trip.id + '/complete');
        const historical = await guideOps(lead, 'GET', tripPath + '/overview');
        assert.equal(historical.trip.status, 'COMPLETED');
        assert.equal(historical.travelerManifest.length, 0);
        assert.equal(historical.safetyAlerts.length, 0);
        assert.equal(historical.permits.length, 0);
        assert.equal(historical.updates.length, 2);
        assert.equal(
          (await guideOps(lead, 'GET', '/incidents?tripId=' + trip.id)).total,
          1,
        );
        await guideOps(lead, 'GET', tripPath + '/permits', undefined, 404);
        await guideOps(
          lead,
          'POST',
          tripPath + '/updates',
          {
            staffAssignmentId: assignment.id,
            title: 'Historical edit',
            message: 'Too late to change.',
            status: 'OTHER',
          },
          404,
        );
      },
    );
  } finally {
    await app.close();
    await db.$disconnect();
  }
});
