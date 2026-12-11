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

const password = 'test-phase-six-passphrase';
const today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kathmandu',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format();
const date = new Date(today + 'T00:00:00.000Z');
const request = (client, side, method, path, input, status = 200, headers) =>
  client.request(
    '/api/v1/' + side + '/finance' + path,
    input,
    status,
    headers,
    method,
  );

async function temporaryLogin(client, email, temporaryPassword) {
  await client.call('/sign-in/email', { email, password: temporaryPassword });
  await client.call('/password/change', {
    currentPassword: temporaryPassword,
    newPassword: password,
  });
  await client.call('/sign-in/email', { email, password });
}

async function establishRoles(port, db, secret) {
  const technical = browser(port);
  const email = 'finance-root@example.test';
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
  await technical.call('/sign-in/email', { email, password });
  await technical.call('/two-factor/verify-totp', { code: await otp.totp() });
  const adminEmail = 'finance-admin@example.test';
  const adminAccount = await technical.call(
    '/managed-accounts/create',
    { email: adminEmail, fullName: 'Finance Admin' },
    201,
  );
  const setup = browser(port);
  await temporaryLogin(setup, adminEmail, adminAccount.temporaryPassword);
  const { totpURI } = await setup.call('/two-factor/enable', { password });
  const adminOtp = otpFromUri(totpURI);
  await setup.call('/two-factor/verify-totp', { code: await adminOtp.totp() });
  await setup.call('/sign-out', {});
  const admin = browser(port);
  await admin.call('/sign-in/email', { email: adminEmail, password });
  await admin.call('/two-factor/verify-totp', { code: await adminOtp.totp() });
  const guides = [];
  for (const name of ['lead', 'assistant']) {
    const guideEmail = 'finance-' + name + '@example.test';
    const { account, temporaryPassword } = await admin.call(
      '/managed-accounts/create',
      {
        email: guideEmail,
        fullName: 'Guide ' + name,
      },
      201,
    );
    const client = browser(port);
    await temporaryLogin(client, guideEmail, temporaryPassword);
    guides.push({ client, userId: account.id });
  }
  return { admin, technical, guides };
}

async function oneConflict(writes) {
  const results = await Promise.allSettled(writes);
  assert.equal(
    results.filter((row) => row.status === 'fulfilled').length,
    1,
    results.map((r) => r.reason?.stack ?? 'ok').join('\n'),
  );
  const failed = results.find((row) => row.status === 'rejected');
  assert.equal(failed.reason.actual, 409, failed.reason.stack);
  return results.findIndex((row) => row.status === 'fulfilled');
}

test('financial HTTP workflows on MariaDB', async (t) => {
  const url = process.env.FINANCE_TEST_DATABASE_URL;
  assert.ok(
    url && new URL(url).pathname.endsWith('_test'),
    'Use a migrated disposable finance schema.',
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
    assert.equal(await db.payment.count(), 0);
    await app.listen(0, '127.0.0.1');
    const port = app.getHttpServer().address().port;
    const visitor = browser(port);
    const {
      admin,
      technical,
      guides: [lead, assistant],
    } = await establishRoles(port, db, secret);
    const finance = (method, path, input, status, headers) =>
      request(admin, 'admin', method, path, input, status, headers);
    const guide = (person, method, path, input, status, headers) =>
      request(person.client, 'guide', method, path, input, status, headers);
    const destination = await db.destination.create({
      data: { name: 'Ridge', slug: 'ridge' },
    });
    const pkg = await db.trekPackage.create({
      data: {
        destinationId: destination.id,
        title: 'Ridge Trek',
        slug: 'ridge-trek',
        summary: 'Ridge trek.',
        description: 'Ridge trek.',
        type: 'DAY_HIKE',
        difficulty: 'EASY',
        durationDays: 1,
        startingPrice: '10000',
        currency: 'NPR',
        bestMonths: [],
        highlights: [],
        inclusions: [],
        exclusions: [],
      },
    });
    const trip = await db.trip.create({
      data: {
        packageId: pkg.id,
        title: pkg.title,
        reference: 'FINANCE-TEST-TRIP',
        type: 'GROUP',
        startDate: date,
        endDate: date,
        capacity: 4,
        status: 'CONFIRMED',
        itinerarySnapshot: [
          { dayNumber: 1, title: 'Ridge', description: 'Walk the ridge.' },
        ],
      },
    });
    const customer = await db.customer.create({
      data: { fullName: 'Customer', email: 'customer@example.test' },
    });
    let bookingCount = 0;
    const addBooking = (currency, amount, tripId, status = 'CONFIRMED') =>
      db.booking.create({
        data: {
          bookingReference: 'FIN-BOOKING-' + ++bookingCount,
          customerId: customer.id,
          packageId: pkg.id,
          packageTitleSnapshot: pkg.title,
          tripId,
          startDate: date,
          endDate: date,
          groupSize: 1,
          totalAmount: amount,
          status,
          confirmedAt: status === 'CONFIRMED' ? date : null,
          currency,
          source: 'EMAIL',
        },
      });
    const npr = await addBooking('NPR', '100000', trip.id);
    const usd = await addBooking('USD', '100', trip.id);
    const extra = await addBooking('NPR', '100', undefined, 'PENDING');
    const assignments = [];
    for (const [index, person] of [lead, assistant].entries()) {
      const staff = await db.staffMember.create({
        data: {
          userId: person.userId,
          fullName: 'Fixture Guide ' + index,
          phone: '+9779801234567',
          type: index === 0 ? 'GUIDE' : 'ASSISTANT_GUIDE',
          employmentType: 'FREELANCE',
          languages: [],
          expertise: [],
          licenseNumber: 'LIC-' + index,
          licenseExpiresAt: date,
          dailyRate: '1000.25',
        },
      });
      assignments.push(
        await db.staffAssignment.create({
          data: {
            tripId: trip.id,
            staffMemberId: staff.id,
            role: index === 0 ? 'LEAD_GUIDE' : 'ASSISTANT_GUIDE',
            startDate: date,
            endDate: date,
            dailyRate: index === 0 ? '1000.25' : '0',
            payableDays: 2,
            allowance: index === 0 ? '100' : '0',
            status: 'ACCEPTED',
          },
        }),
      );
    }
    const [assignment, otherAssignment] = assignments;
    const payBody = (booking, amount, fx, details = {}) => ({
      idempotencyKey: randomUUID(),
      amount,
      currency: booking.currency,
      exchangeRateToNpr: fx,
      transactionDate: today,
      paymentMethod: 'CASH',
      ...details,
    });
    const receipts = (booking, data, status = 201) =>
      finance('POST', '/bookings/' + booking.id + '/receipts', data, status);
    const refunds = (booking, data, status = 201) =>
      finance('POST', '/bookings/' + booking.id + '/refunds', data, status);
    const paymentVoid = (booking, payment, status = 200) =>
      finance(
        'POST',
        '/bookings/' + booking.id + '/payments/' + payment.id + '/void',
        { reason: 'Fixture correction' },
        status,
      );
    const bookingSummary = (booking) =>
      finance('GET', '/bookings/' + booking.id + '/summary');
    const tripSummary = () => finance('GET', '/trips/' + trip.id + '/summary');
    const compensation = () =>
      finance('GET', '/assignments/' + assignment.id + '/compensation');
    const expenseBody = (data = {}) => ({
      idempotencyKey: randomUUID(),
      tripId: trip.id,
      staffAssignmentId: assignment.id,
      category: 'FOOD',
      description: 'Lunch expense',
      amount: '12.3456',
      currency: 'USD',
      exchangeRateToNpr: '2.12345678',
      expenseDate: today,
      fundingSource: 'STAFF_PERSONAL',
      receiptReference: 'receipt-metadata',
      ...data,
    });
    const decide = (expense, action, input, status = 200) =>
      finance('POST', '/expenses/' + expense.id + '/' + action, input, status);
    const staffPay = (data, status = 201) =>
      finance(
        'POST',
        '/assignments/' + assignment.id + '/payments',
        {
          idempotencyKey: randomUUID(),
          paymentDate: today,
          paymentMethod: 'BANK_TRANSFER',
          ...data,
        },
        status,
      );
    let original;
    let personal;

    await t.test(
      'finance role isolation and trusted-origin checks',
      async () => {
        const docs = await visitor.request('/api/docs-json', undefined, 200);
        assert.ok(
          docs.paths['/api/v1/admin/finance/bookings/{id}/refunds'].post,
        );
        assert.ok(docs.paths['/api/v1/guide/finance/expenses'].post);
        for (const side of ['admin', 'guide']) {
          await request(visitor, side, 'GET', '/expenses', undefined, 401);
          await request(technical, side, 'GET', '/expenses', undefined, 403);
        }
        await request(
          lead.client,
          'admin',
          'GET',
          '/trips/' + trip.id + '/summary',
          undefined,
          403,
        );
        await request(admin, 'guide', 'GET', '/expenses', undefined, 403);
        await guide(lead, 'POST', '/expenses', expenseBody(), 403, {
          origin: 'https://untrusted.example.test',
        });
      },
    );

    await t.test(
      'partial receipts, idempotency and concurrent overpayment prevention',
      async () => {
        await receipts(usd, payBody(usd, '10'), 400);
        await receipts(usd, payBody(npr, '10'), 400);
        await receipts(npr, payBody(npr, '10', '2'), 400);
        await receipts(npr, payBody(npr, '10.00001'), 400);
        const deposit = payBody(usd, '40.1234', '133.12345678');
        const sameRequest = await Promise.all([
          receipts(usd, deposit),
          receipts(usd, deposit),
        ]);
        original = sameRequest[0].payment;
        assert.equal(original.id, sameRequest[1].payment.id);
        assert.equal(Object.hasOwn(original, 'requestHash'), false);
        await receipts(usd, { ...deposit, amount: '40' }, 409);
        await receipts(
          npr,
          { ...deposit, currency: 'NPR', exchangeRateToNpr: '1' },
          409,
        );
        assert.equal((await bookingSummary(usd)).receivedNpr, '5341.37');
        assert.equal((await bookingSummary(usd)).outstandingBalance, '59.8766');
        assert.equal(
          (await bookingSummary(usd)).paymentStatus,
          'PARTIALLY_PAID',
        );
        await oneConflict([
          receipts(usd, payBody(usd, '50', '132')),
          receipts(usd, payBody(usd, '50', '132')),
        ]);
        assert.equal((await bookingSummary(usd)).totalReceived, '90.1234');
        assert.equal((await tripSummary()).estimatedGrossProfitNpr, null);
        const global = await finance(
          'GET',
          '/summaries/outstanding-customers?limit=20',
        );
        assert.ok(
          global.bookings.find(({ bookingId }) => bookingId === usd.id),
        );
        await receipts(npr, payBody(npr, '100000'));
        assert.equal((await bookingSummary(npr)).paymentStatus, 'PAID');
      },
    );

    await t.test(
      'refund concurrency, receipt dependencies and immutable financial history',
      async () => {
        const refund = (amount) =>
          payBody(usd, amount, '133.12345678', {
            originalPaymentId: original.id,
          });
        await refunds(usd, refund('10'));
        await oneConflict([
          refunds(usd, refund('25')),
          refunds(usd, refund('25')),
        ]);
        await refunds(usd, refund('5.1234'));
        assert.equal((await bookingSummary(usd)).totalRefunded, '40.1234');
        assert.equal((await bookingSummary(usd)).netReceived, '50');
        await refunds(usd, refund('0.0001'), 409);
        await paymentVoid(usd, original, 409);
        await receipts(usd, payBody(usd, '50', '130'));
        assert.equal((await bookingSummary(usd)).netReceived, '100');

        const first = (await receipts(extra, payBody(extra, '100'))).payment;
        const r = (
          await refunds(
            extra,
            payBody(extra, '25', undefined, { originalPaymentId: first.id }),
          )
        ).payment;
        const topup = (await receipts(extra, payBody(extra, '25'))).payment;
        await paymentVoid(extra, r, 409);
        await paymentVoid(extra, topup);
        await paymentVoid(extra, r);
        const voided = (await paymentVoid(extra, first)).payment;
        assert.equal(voided.status, 'VOIDED');
        assert.equal(voided.amount, '100');
        assert.ok(voided.voidedById);
        assert.equal(
          (await finance('GET', '/bookings/' + extra.id + '/payments')).total,
          3,
        );
        await admin.request(
          '/api/v1/admin/bookings/' + extra.id,
          { currency: 'USD', totalAmount: '90' },
          409,
          {},
          'PATCH',
        );
        const refundFixture = await addBooking('NPR', '20');
        const receipt = (
          await receipts(refundFixture, payBody(refundFixture, '20'))
        ).payment;
        await admin.request(
          '/api/v1/admin/bookings/' + refundFixture.id + '/cancel',
          { reason: 'Fixture cancellation' },
          200,
          {},
          'POST',
        );
        assert.equal((await bookingSummary(refundFixture)).totalRefunded, '0');
        await receipts(refundFixture, payBody(refundFixture, '1'), 409);
        await refunds(
          refundFixture,
          payBody(refundFixture, '20', undefined, {
            originalPaymentId: receipt.id,
          }),
        );
        assert.equal(
          (await bookingSummary(refundFixture)).paymentStatus,
          'REFUNDED',
        );
        assert.equal((await bookingSummary(refundFixture)).agreedAmount, '20');
      },
    );

    await t.test(
      'expense ownership, review, withdrawal, conversion and general costs',
      async () => {
        const submitted = expenseBody();
        personal = (await guide(lead, 'POST', '/expenses', submitted, 201))
          .expense;
        assert.equal(personal.status, 'PENDING');
        assert.equal(
          (await guide(lead, 'POST', '/expenses', submitted, 201)).expense.id,
          personal.id,
        );
        await guide(
          assistant,
          'GET',
          '/expenses/' + personal.id,
          undefined,
          404,
        );
        await guide(
          assistant,
          'PATCH',
          '/expenses/' + personal.id,
          { description: 'Wrong owner' },
          404,
        );
        await guide(assistant, 'POST', '/expenses', submitted, 404);
        await request(
          lead.client,
          'admin',
          'POST',
          '/expenses/' + personal.id + '/approve',
          undefined,
          403,
        );
        await guide(lead, 'PATCH', '/expenses/' + personal.id, {
          description: 'Updated lunch note',
        });
        assert.equal((await tripSummary()).approvedOperationalExpensesNpr, '0');
        await decide(personal, 'approve');
        await guide(
          lead,
          'PATCH',
          '/expenses/' + personal.id,
          { description: 'After approval' },
          409,
        );
        const visible = (await guide(lead, 'GET', '/expenses/' + personal.id))
          .expense;
        for (const field of [
          'reviewedById',
          'submittedById',
          'requestHash',
          'voidedById',
        ])
          assert.equal(Object.hasOwn(visible, field), false);
        assert.equal(visible.status, 'APPROVED');
        assert.equal(lead.client.headers()['cache-control'], 'no-store');
        assert.equal((await guide(assistant, 'GET', '/expenses')).total, 0);
        assert.equal(
          (await tripSummary()).approvedOperationalExpensesNpr,
          '26.22',
        );
        const pending = (
          await guide(lead, 'POST', '/expenses', expenseBody(), 201)
        ).expense;
        await guide(lead, 'POST', '/expenses/' + pending.id + '/withdraw');
        assert.equal(
          (await finance('GET', '/expenses/' + pending.id)).expense.status,
          'VOIDED',
        );
        const general = (
          await finance(
            'POST',
            '/expenses',
            expenseBody({
              tripId: undefined,
              staffAssignmentId: undefined,
              amount: '12.341',
              exchangeRateToNpr: '2',
              category: 'OFFICE',
              fundingSource: 'COMPANY',
            }),
            201,
          )
        ).expense;
        await decide(general, 'approve');
        const reports = await finance(
          'GET',
          '/summaries/general-expenses?from=' + today + '&to=' + today,
        );
        assert.equal(reports.totalApprovedNpr, '24.68');
        assert.deepEqual(reports.totalsByCurrency, [
          { currency: 'USD', amount: '12.341' },
        ]);
        await decide(general, 'void', { reason: 'Wrong receipt' });
        assert.equal(
          (await finance('GET', '/summaries/general-expenses'))
            .totalApprovedNpr,
          '0',
        );
      },
    );

    await t.test(
      'compensation snapshots, wage ceiling and reimbursement deduplication',
      async () => {
        await db.staffMember.update({
          where: { id: assignment.staffMemberId },
          data: { dailyRate: '9000' },
        });
        assert.equal((await compensation()).agreedNpr, '2100.5');
        await staffPay({ type: 'ADVANCE', amount: '500' });
        const outstanding = await finance(
          'GET',
          '/summaries/staff-obligations?limit=2',
        );
        assert.equal(outstanding.assignments[0].outstandingNpr, '1600.5');
        await oneConflict([
          staffPay({ type: 'SETTLEMENT', amount: '1600.50' }),
          staffPay({ type: 'SETTLEMENT', amount: '1600.50' }),
        ]);
        await staffPay({ type: 'SETTLEMENT', amount: '0.01' }, 409);
        await oneConflict([
          staffPay({ type: 'REIMBURSEMENT', expenseId: personal.id }),
          staffPay({ type: 'REIMBURSEMENT', expenseId: personal.id }),
        ]);
        await decide(personal, 'void', { reason: 'Reimbursed expense' }, 409);
        const result = await compensation();
        assert.equal(result.outstandingNpr, '0');
        assert.equal(result.paidNpr, '2100.5');
        assert.equal(result.reimbursedNpr, '26.22');
        const { payments } = await finance(
          'GET',
          '/assignments/' + assignment.id + '/payments',
        );
        const compensationAdvance = payments.find(
          (payment) => payment.type === 'ADVANCE',
        );
        const corrected = await finance(
          'POST',
          '/assignments/' +
            assignment.id +
            '/payments/' +
            compensationAdvance.id +
            '/void',
          { reason: 'Wrong bank reference' },
        );
        assert.equal(corrected.payment.status, 'VOIDED');
        assert.equal((await compensation()).outstandingNpr, '500');
        await staffPay({ type: 'ADVANCE', amount: '500' });
        await admin.request(
          '/api/v1/admin/trips/' + trip.id + '/assignments/' + assignment.id,
          { dailyRate: '1' },
          409,
          {},
          'PATCH',
        );
        await guide(
          assistant,
          'GET',
          '/assignments/' + assignment.id + '/compensation',
          undefined,
          404,
        );
        await guide(
          lead,
          'GET',
          '/assignments/' + otherAssignment.id + '/payments',
          undefined,
          404,
        );
        const history = await guide(
          lead,
          'GET',
          '/assignments/' + assignment.id + '/payments',
        );
        assert.equal(history.total, 4);
        assert.equal(Object.hasOwn(history.payments[0], 'recordedById'), false);
        assert.equal(
          (await tripSummary()).approvedOperationalExpensesNpr,
          '26.22',
        );
      },
    );

    await t.test(
      'advance reconciliation serializes cash returns and expense approvals',
      async () => {
        const { advance } = await finance(
          'POST',
          '/trips/' + trip.id + '/advances',
          {
            idempotencyKey: randomUUID(),
            staffAssignmentId: assignment.id,
            amount: '100',
            notes: 'Internal advance metadata',
          },
          201,
        );
        await guide(
          assistant,
          'GET',
          '/advances/' + advance.id,
          undefined,
          404,
        );
        const guideLedger = await guide(lead, 'GET', '/advances/' + advance.id);
        assert.equal(Object.hasOwn(guideLedger.advance, 'issuedById'), false);
        assert.equal(Object.hasOwn(guideLedger.advance, 'notes'), false);
        assert.equal(
          (await tripSummary()).approvedOperationalExpensesNpr,
          '26.22',
        );
        const advancePath = '/advances/' + advance.id;
        await finance('POST', advancePath + '/settle', undefined, 409);
        const spend = async () =>
          (
            await guide(
              lead,
              'POST',
              '/expenses',
              expenseBody({
                amount: '70',
                currency: 'NPR',
                exchangeRateToNpr: undefined,
                fundingSource: 'TRIP_ADVANCE',
                tripAdvanceId: advance.id,
              }),
              201,
            )
          ).expense;
        const pending = await spend();
        const another = await spend();
        const cash = (amount, idempotencyKey = randomUUID()) =>
          finance(
            'POST',
            advancePath + '/returns',
            { amount, idempotencyKey },
            201,
          );
        const winner = await oneConflict([
          decide(pending, 'approve'),
          cash('40'),
        ]);
        if (winner === 1) {
          const { returns } = await finance('GET', advancePath);
          await finance(
            'POST',
            advancePath + '/returns/' + returns[0].id + '/void',
            { reason: 'Incorrect return' },
          );
          await decide(pending, 'approve');
        }
        await decide(another, 'approve', undefined, 409);
        const key = randomUUID();
        const one = (await cash('10', key)).cashReturn;
        assert.equal((await cash('10', key)).cashReturn.id, one.id);
        await finance('POST', advancePath + '/returns/' + one.id + '/void', {
          reason: 'Incorrect return amount',
        });
        await cash('10');
        await cash('20');
        await finance('POST', advancePath + '/settle', undefined, 409);
        await decide(another, 'reject', {
          reason: 'Insufficient unused funds',
        });
        const settled = (await finance('POST', advancePath + '/settle'))
          .advance;
        assert.equal(settled.status, 'SETTLED');
        assert.equal(settled.returnedAmount, '30');
        const ledger = await finance('GET', advancePath);
        assert.equal(ledger.advance.outstandingNpr, '0');
        assert.equal(
          ledger.returns.filter((row) => row.status === 'RECORDED').length,
          2,
        );
        assert.equal(
          ledger.returns.find((row) => row.id === one.id).status,
          'VOIDED',
        );
        await decide(pending, 'void', { reason: 'Settled advance' }, 409);
        const summary = await tripSummary();
        assert.equal(summary.approvedOperationalExpensesNpr, '96.22');
        assert.equal(summary.operationalAdvancesIssuedNpr, '100');
        assert.equal(summary.unsettledAdvanceBalanceNpr, '0');
        assert.equal(summary.reimbursementsPaidNpr, '26.22');
        assert.equal(summary.agreedStaffCompensationNpr, '2100.5');
        assert.equal(summary.netCashReceivedNpr, '113100.01');
        assert.equal(summary.estimatedGrossProfitNpr, '110903.28');
        assert.equal(summary.bookingTotalsByCurrency.length, 2);
        assert.equal(
          (await finance('GET', '/summaries/unsettled-advances')).total,
          0,
        );
      },
    );
  } finally {
    await app.close();
    await db.$disconnect();
  }
});
