const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
const { mkdtemp, rm, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');
const { browser, origin, webOrigin } = require('./auth-http-client.cjs');
const { createRoleFixtures } = require('./role-fixtures.cjs');
const {
  createDatabase,
} = require('../dist/src/auth/providers/auth-database.provider.js');
const { createApp } = require('../dist/src/main.js');
const today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kathmandu',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format();

test('complete reservation-to-departure workflow, dashboards, audit and production smoke', async () => {
  const url = process.env.REPORTS_TEST_DATABASE_URL;
  assert.ok(
    url && new URL(url).pathname.endsWith('_test'),
    'Use an isolated migrated schema.',
  );
  const secret = randomBytes(32).toString('hex');
  const dir = await mkdtemp(join(tmpdir(), 'crest-reports-media-'));
  Object.assign(process.env, {
    DATABASE_URL: url,
    BETTER_AUTH_SECRET: secret,
    BETTER_AUTH_URL: origin,
    BETTER_AUTH_TRUSTED_ORIGINS: webOrigin,
    NODE_ENV: 'test',
    MEDIA_DIRECTORY: dir,
    TRUSTED_PROXY_IPS: '',
  });
  const db = createDatabase(url);
  let app;
  try {
    assert.equal(await db.user.count(), 0);
    app = await createApp();
    await app.listen(0, '127.0.0.1');
    const port = app.getHttpServer().address().port;
    const { admin, technical, guides } = await createRoleFixtures(
      db,
      port,
      secret,
    );
    const [lead, other] = guides;
    const publicUser = browser(port);
    const request = (client, method, path, data, status = 200) =>
      client.request('/api/v1' + path, data, status, {}, method);
    const manage = (method, path, data, status) =>
      request(admin, method, '/admin' + path, data, status);
    const finance = (method, path, data, status) =>
      manage(method, '/finance' + path, data, status);
    const asGuide = (method, path, data, status) =>
      request(lead.client, method, '/guide' + path, data, status);
    const period = '?from=' + today + '&to=' + today;
    for (const [client, status] of [
      [publicUser, 401],
      [technical, 403],
      [lead.client, 403],
    ]) {
      await request(client, 'GET', '/admin/dashboard', undefined, status);
      await request(
        client,
        'GET',
        '/admin/exports/bookings',
        undefined,
        status,
      );
    }
    await request(admin, 'GET', '/guide/dashboard', undefined, 403);
    const docs = await publicUser.request('/api/docs-json', undefined, 200);
    assert.ok(docs.paths['/api/v1/auth/sign-in/email'].post.requestBody);
    assert.ok(docs.paths['/api/v1/admin/exports/{type}'].get);
    const health = await request(publicUser, 'GET', '/health/ready');
    assert.deepEqual(health, { status: 'ok' });
    assert.ok(publicUser.headers()['x-request-id']);
    assert.match(
      publicUser.headers()['access-control-expose-headers'],
      /x-request-id/i,
    );
    await request(admin, 'GET', '/admin/destinations');
    assert.equal(admin.headers()['cache-control'], 'no-store');

    const { destination } = await manage(
      'POST',
      '/destinations',
      { name: 'Trailhead', slug: 'trailhead' },
      201,
    );
    const { package: pkg } = await manage(
      'POST',
      '/packages',
      {
        destinationId: destination.id,
        title: '=1+1',
        slug: 'trail',
        type: 'DAY_HIKE',
        difficulty: 'EASY',
        summary: 'Day trek',
        description: 'Walk the ridge.',
        durationDays: 1,
        startingPrice: '10000',
        currency: 'NPR',
      },
      201,
    );
    await manage(
      'POST',
      '/packages/' + pkg.id + '/itinerary',
      { dayNumber: 1, title: 'Ridge', description: 'Walk the trail.' },
      201,
    );
    await manage('PATCH', '/packages/' + pkg.id + '/status', {
      status: 'PUBLISHED',
    });
    await request(
      publicUser,
      'POST',
      '/inquiries',
      {
        fullName: 'Private Customer',
        email: 'private-customer@example.test',
        packageId: pkg.id,
        groupSize: 1,
      },
      201,
    );
    const inquiries = await manage('GET', '/inquiries');
    const { booking } = await manage(
      'POST',
      '/inquiries/' + inquiries.inquiries[0].id + '/convert',
      {
        startDate: today,
        endDate: today,
        groupSize: 1,
        totalAmount: '10000.1234',
        currency: 'NPR',
      },
      201,
    );
    await manage('POST', '/bookings/' + booking.id + '/confirm');
    await manage(
      'POST',
      '/bookings/' + booking.id + '/travelers',
      {
        fullName: 'Private Traveler',
        email: 'private-traveler@example.test',
      },
      201,
    );
    const { trip } = await manage(
      'POST',
      '/trips',
      {
        packageId: pkg.id,
        title: 'Ridge departure',
        type: 'GROUP',
        startDate: today,
        endDate: today,
        capacity: 2,
      },
      201,
    );
    const tripPath = '/trips/' + trip.id;
    await manage(
      'POST',
      tripPath + '/bookings',
      { bookingId: booking.id },
      201,
    );
    const { assignment } = await manage(
      'POST',
      tripPath + '/assignments',
      {
        staffMemberId: lead.staff.id,
        role: 'LEAD_GUIDE',
        startDate: today,
        endDate: today,
        dailyRate: '1000.50',
        payableDays: 1,
      },
      201,
    );
    await asGuide('POST', '/assignments/' + assignment.id + '/accept');
    await manage('POST', tripPath + '/confirm');
    const { task } = await manage(
      'POST',
      '/operations' + tripPath + '/tasks',
      {
        title: 'Check transfer',
        category: 'TRANSPORTATION',
        assignedStaffAssignmentId: assignment.id,
      },
      201,
    );
    assert.equal(
      (await asGuide('GET', '/dashboard')).pendingAssignedTasks[0].id,
      task.id,
    );
    await asGuide(
      'POST',
      '/operations' + tripPath + '/tasks/' + task.id + '/complete',
    );

    await finance(
      'POST',
      '/bookings/' + booking.id + '/receipts',
      {
        idempotencyKey: randomUUID(),
        amount: '10000.1234',
        currency: 'NPR',
        paymentMethod: 'CASH',
        transactionDate: today,
      },
      201,
    );
    const { advance } = await finance(
      'POST',
      tripPath + '/advances',
      {
        idempotencyKey: randomUUID(),
        staffAssignmentId: assignment.id,
        amount: '500',
      },
      201,
    );
    const { expense } = await asGuide(
      'POST',
      '/finance/expenses',
      {
        idempotencyKey: randomUUID(),
        tripId: trip.id,
        staffAssignmentId: assignment.id,
        category: 'FOOD',
        description: 'Trail meals',
        amount: '200.25',
        currency: 'NPR',
        expenseDate: today,
        fundingSource: 'TRIP_ADVANCE',
        tripAdvanceId: advance.id,
      },
      201,
    );
    await finance('POST', '/expenses/' + expense.id + '/approve');
    await finance(
      'POST',
      '/advances/' + advance.id + '/returns',
      { idempotencyKey: randomUUID(), amount: '299.75' },
      201,
    );
    await finance('POST', '/advances/' + advance.id + '/settle');
    await finance(
      'POST',
      '/assignments/' + assignment.id + '/payments',
      {
        idempotencyKey: randomUUID(),
        type: 'SETTLEMENT',
        amount: '1000.50',
        paymentDate: today,
        paymentMethod: 'CASH',
      },
      201,
    );
    assert.equal(
      (await manage('GET', '/operations' + tripPath + '/readiness')).ready,
      true,
    );
    await manage('POST', tripPath + '/start');
    await asGuide(
      'POST',
      '/operations' + tripPath + '/updates',
      {
        staffAssignmentId: assignment.id,
        title: 'On track',
        message: 'Reached the first stop.',
        dayNumber: 1,
        status: 'ON_TRACK',
      },
      201,
    );
    const { incident } = await asGuide(
      'POST',
      '/operations' + tripPath + '/incidents',
      {
        staffAssignmentId: assignment.id,
        category: 'WEATHER',
        severity: 'LOW',
        title: 'Brief rain',
        description: 'Paused briefly',
        occurredAt: new Date(Date.now() - 1000).toISOString(),
      },
      201,
    );
    await manage('POST', '/operations/incidents/' + incident.id + '/resolve', {
      reason: 'Route reopened',
    });
    const personal = await asGuide('GET', '/dashboard');
    assert.equal(personal.currentTrip.id, trip.id);
    assert.equal(personal.compensation.agreedNpr, '1000.5');
    assert.equal(personal.compensation.outstandingNpr, '0');
    assert.equal(personal.expenseStatus[0].status, 'APPROVED');
    assert.equal(personal.recentUpdates.length, 1);
    for (const secretValue of [
      'Private Traveler',
      'private-customer@example.test',
      '10000.1234',
      'estimatedGrossProfitNpr',
      'Private staff notes',
    ])
      assert.equal(
        JSON.stringify(personal).includes(secretValue),
        false,
        secretValue,
      );
    assert.equal(
      (await request(other.client, 'GET', '/guide/dashboard')).currentTrip,
      null,
    );
    await manage('POST', tripPath + '/complete');
    assert.equal(
      (await db.booking.findUnique({ where: { id: booking.id } })).status,
      'COMPLETED',
    );
    assert.equal(
      (await db.staffAssignment.findUnique({ where: { id: assignment.id } }))
        .status,
      'COMPLETED',
    );

    const reports = await manage('GET', '/reports/financial' + period);
    assert.deepEqual(reports.customerTransactions, [
      {
        currency: 'NPR',
        type: 'RECEIPT',
        amount: '10000.1234',
        npr: '10000.12',
      },
    ]);
    assert.equal(reports.approvedExpenses[0].amount, '200.25');
    assert.equal(reports.outstanding.staffCompensationNpr, '0');
    assert.equal(reports.outstanding.unsettledAdvanceCount, 0);
    assert.deepEqual(reports.operationalCash, {
      issuedNpr: '500',
      returnedNpr: '299.75',
    });
    const profit = await manage(
      'GET',
      '/reports/trips/' + trip.id + '/profitability',
    );
    assert.equal(profit.estimatedGrossProfitNpr, '8799.37');
    assert.equal(profit.grossMarginPercent, '87.99');
    const dashboard = await manage('GET', '/dashboard' + period);
    assert.equal(dashboard.operations.completedTrips, 1);
    assert.equal(dashboard.operations.unresolvedIncidents, 0);
    assert.equal(dashboard.sales.inquiryConversionPercent, '100');
    assert.equal(dashboard.sales.trends[0].day, today);
    const workforce = await manage('GET', '/reports/workforce' + period);
    const guideResult = workforce.staff.find(({ id }) => id === lead.staff.id);
    assert.equal(guideResult.utilizationPercent, '100');
    assert.equal(guideResult.assignments[0].compensation.paidNpr, '1000.5');
    const csv = await fetch(
      'http://127.0.0.1:' + port + '/api/v1/admin/exports/bookings' + period,
      { headers: { cookie: admin.cookieHeader() } },
    );
    assert.equal(csv.status, 200);
    assert.match(csv.headers.get('content-type'), /text\/csv/);
    const text = await csv.text();
    assert.match(text, /"'=1\+1"/);
    assert.match(text, /10000\.1234/);
    assert.doesNotMatch(text, /private-customer|Private Traveler/);
    for (const type of [
      'payments',
      'expenses',
      'staff-payments',
      'staff-assignments',
      'trip-profitability',
    ]) {
      const response = await fetch(
        'http://127.0.0.1:' + port + '/api/v1/admin/exports/' + type + period,
        { headers: { cookie: admin.cookieHeader() } },
      );
      assert.equal(response.status, 200, type);
      assert.equal(
        (await response.text()).trim().split('\r\n').length,
        2,
        type,
      );
    }
    const { post } = await manage(
      'POST',
      '/content/blog',
      { title: 'Report', slug: 'report', excerpt: 'Trail', content: 'Walk' },
      201,
    );
    await manage('PATCH', '/content/blog/' + post.id + '/status', {
      status: 'PUBLISHED',
    });
    const audit = await request(admin, 'GET', '/audit/business?limit=50');
    for (const label of [
      'BOOKING_CONFIRMED',
      'TRIP_START',
      'TRIP_COMPLETE',
      'ASSIGNMENT_CREATED',
      'ASSIGNMENT_ACCEPTED',
      'RECEIPT_RECORDED',
      'ADVANCE_ISSUED',
      'EXPENSE_APPROVE',
      'INCIDENT_RESOLVED',
      'BLOG_PUBLISHED',
    ])
      assert.ok(
        audit.events.some(
          (event) => event.operation === label && event.actorId,
        ),
        label,
      );
    assert.doesNotMatch(
      JSON.stringify(audit),
      /Private Customer|10000\.1234|token|password/i,
    );
    await request(technical, 'GET', '/audit/business', undefined, 403);
    await request(admin, 'GET', '/audit/technical', undefined, 403);
    assert.ok(
      (await request(technical, 'GET', '/audit/technical')).events.length,
    );
    await app.close();

    Object.assign(process.env, {
      NODE_ENV: 'production',
      BETTER_AUTH_URL: 'https://api.example.test',
      BETTER_AUTH_TRUSTED_ORIGINS: 'https://admin.example.test',
    });
    app = await createApp();
    await app.listen(0, '127.0.0.1');
    const prod = browser(app.getHttpServer().address().port);
    await request(prod, 'GET', '/health/live');
    await request(prod, 'GET', '/health/ready');
    await prod.request('/api/docs-json', undefined, 404);
    await app.close();
    const blocked = join(dir, 'blocked');
    await writeFile(blocked, 'not a storage directory');
    process.env.MEDIA_DIRECTORY = blocked;
    app = await createApp();
    await app.listen(0, '127.0.0.1');
    const degraded = browser(app.getHttpServer().address().port);
    assert.deepEqual(
      await request(degraded, 'GET', '/health/ready', undefined, 503),
      { status: 'unavailable' },
    );
  } finally {
    await app?.close();
    await db.$disconnect();
    await rm(dir, { recursive: true, force: true });
  }
});
