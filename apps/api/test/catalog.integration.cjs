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

const password = 'catalog-integration-password';
const trek = {
  title: 'Annapurna Ridge',
  slug: 'Annapurna Ridge',
  summary: 'A short ridge trek.',
  description: 'Two days on the Annapurna foothills.',
  type: 'TREKKING',
  difficulty: 'MODERATE',
  durationDays: 2,
  startingPrice: '14500.1250',
  currency: 'npr',
  minGroupSize: 2,
  maxGroupSize: 8,
  bestMonths: [3, 4, 10],
  highlights: ['Ridge views'],
  inclusions: ['Local guide'],
  exclusions: ['Flights'],
};

const dayOne = {
  dayNumber: 1,
  title: 'First camp',
  description: 'Walk to the first camp.',
  distanceKm: '7.250',
  meals: ['Lunch'],
};
const dayTwo = {
  dayNumber: 2,
  title: 'Second camp',
  description: 'Walk along the ridge.',
};

function route(client, method, path, body, status = 200, headers) {
  return client.request('/api/v1' + path, body, status, headers, method);
}

async function useTemporaryPassword(client, email, temporaryPassword) {
  await client.call('/sign-in/email', { email, password: temporaryPassword });
  await client.call('/password/change', {
    currentPassword: temporaryPassword,
    newPassword: password,
  });
  await client.call('/sign-in/email', { email, password });
}

test('catalog management, ordered content, publishing, visibility, and role isolation over Nest HTTP', async () => {
  const url = process.env.CATALOG_TEST_DATABASE_URL;
  assert.ok(
    url && new URL(url).pathname.endsWith('_test'),
    'Use a migrated disposable catalog database.',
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
    assert.equal(await db.destination.count(), 0);
    assert.equal(await db.trekPackage.count(), 0);
    await app.listen(0, '127.0.0.1');
    const port = app.getHttpServer().address().port;

    const visitor = browser(port);
    await route(visitor, 'GET', '/admin/destinations', undefined, 401);
    await route(visitor, 'POST', '/admin/packages', trek, 401);
    assert.deepEqual(
      (await route(visitor, 'GET', '/destinations')).destinations,
      [],
    );
    assert.deepEqual(
      (await route(visitor, 'GET', '/packages/featured')).packages,
      [],
    );
    const docs = await visitor.request('/api/docs-json', undefined, 200);
    assert.ok(docs.paths['/api/v1/packages/{slug}'].get);
    assert.ok(
      docs.paths['/api/v1/admin/packages/{id}/itinerary'].put.requestBody,
    );

    const technical = browser(port);
    const rootEmail = 'catalog-root@example.test';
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
    await route(
      technical,
      'POST',
      '/admin/destinations',
      { name: 'Annapurna', slug: 'annapurna' },
      403,
    );
    await route(technical, 'GET', '/admin/packages', undefined, 403);
    await route(technical, 'GET', '/packages');

    const adminEmail = 'catalog-admin@example.test';
    const adminAccount = await technical.call(
      '/managed-accounts/create',
      { email: adminEmail, fullName: 'Catalog Admin' },
      201,
    );
    const setup = browser(port);
    await useTemporaryPassword(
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

    const guideEmail = 'catalog-guide@example.test';
    const guideAccount = await admin.call(
      '/managed-accounts/create',
      { email: guideEmail, fullName: 'Catalog Guide' },
      201,
    );
    const guide = browser(port);
    await guide.call('/sign-in/email', {
      email: guideEmail,
      password: guideAccount.temporaryPassword,
    });
    await route(guide, 'GET', '/packages');
    await guide.call('/password/change', {
      currentPassword: guideAccount.temporaryPassword,
      newPassword: password,
    });
    await guide.call('/sign-in/email', { email: guideEmail, password });
    await route(guide, 'GET', '/admin/destinations', undefined, 403);
    await route(guide, 'POST', '/admin/packages', trek, 403);

    await route(
      admin,
      'POST',
      '/admin/destinations',
      { name: 'Annapurna', slug: 'annapurna' },
      403,
      { origin: 'https://foreign.example' },
    );
    await route(
      admin,
      'POST',
      '/admin/destinations',
      { name: 'Annapurna', slug: 'bad/scheme' },
      400,
    );
    await route(
      admin,
      'POST',
      '/admin/destinations',
      { name: 'Annapurna', slug: 'annapurna', coverImageUrl: 'not a url' },
      400,
    );
    const { destination } = await route(
      admin,
      'POST',
      '/admin/destinations',
      { name: 'Annapurna', slug: '  Annapurna Region  ' },
      201,
    );
    assert.equal(destination.slug, 'annapurna-region');
    await route(
      admin,
      'POST',
      '/admin/destinations',
      { name: 'Duplicate', slug: 'ANNAPURNA-REGION' },
      409,
    );
    const { destination: hiddenDestination } = await route(
      admin,
      'POST',
      '/admin/destinations',
      { name: 'Langtang', slug: 'langtang' },
      201,
    );
    await route(
      admin,
      'PATCH',
      '/admin/destinations/' + hiddenDestination.id + '/status',
      { isActive: false },
    );
    const updatedDestination = (
      await route(admin, 'PATCH', '/admin/destinations/' + destination.id, {
        description: 'A region for ridge treks.',
      })
    ).destination;
    assert.equal(updatedDestination.description, 'A region for ridge treks.');
    assert.equal(
      (await route(admin, 'GET', '/admin/destinations/' + destination.id))
        .destination.id,
      destination.id,
    );
    assert.equal(
      (await route(admin, 'GET', '/admin/destinations?isActive=false')).total,
      1,
    );
    assert.deepEqual(
      (
        await route(visitor, 'GET', '/destinations?search=Annapurna&limit=1')
      ).destinations.map(({ slug }) => slug),
      ['annapurna-region'],
    );

    const valid = { ...trek, destinationId: destination.id };
    await route(
      admin,
      'POST',
      '/admin/packages',
      { ...valid, destinationId: randomUUID() },
      404,
    );
    for (const invalid of [
      { startingPrice: '-1.00' },
      { startingPrice: '100.12345' },
      { durationDays: 0 },
      { minGroupSize: 9 },
      { currency: 'QQQ' },
      { bestMonths: [1, 1] },
      { bestMonths: [13] },
      { highlights: ['views', 123] },
      { status: 'PUBLISHED' },
      { slug: 'FEATURED' },
    ]) {
      await route(
        admin,
        'POST',
        '/admin/packages',
        { ...valid, ...invalid },
        400,
      );
    }
    const { package: draft } = await route(
      admin,
      'POST',
      '/admin/packages',
      valid,
      201,
    );
    assert.equal(draft.status, 'DRAFT');
    assert.equal(draft.slug, 'annapurna-ridge');
    assert.equal(draft.startingPrice, '14500.125');
    assert.equal(draft.currency, 'NPR');
    await route(
      admin,
      'POST',
      '/admin/packages',
      { ...valid, slug: 'ANNAPURNA-RIDGE' },
      409,
    );
    const draftPath = '/admin/packages/' + draft.id;
    await route(admin, 'PATCH', draftPath, { maxGroupSize: 1 }, 400);
    await route(admin, 'PATCH', draftPath, {
      currency: 'kwd',
      startingPrice: '740.005',
    });
    assert.deepEqual(
      (await route(admin, 'GET', draftPath)).package.bestMonths,
      [3, 4, 10],
    );
    await route(admin, 'PATCH', draftPath + '/featured', { isFeatured: true });
    await route(
      admin,
      'PATCH',
      draftPath + '/status',
      { status: 'PUBLISHED' },
      409,
    );
    await route(visitor, 'GET', '/packages/' + draft.slug, undefined, 404);
    assert.equal((await route(visitor, 'GET', '/packages/featured')).total, 0);

    const itinerary = draftPath + '/itinerary';
    await route(admin, 'POST', itinerary, { ...dayOne, dayNumber: 0 }, 400);
    await route(admin, 'POST', itinerary, { ...dayOne, dayNumber: 3 }, 400);
    await route(admin, 'POST', itinerary, { ...dayOne, meals: [123] }, 400);
    const concurrent = await Promise.allSettled([
      route(admin, 'POST', itinerary, dayOne, 201),
      route(admin, 'POST', itinerary, dayOne, 201),
    ]);
    assert.equal(
      concurrent.filter(({ status }) => status === 'fulfilled').length,
      1,
    );
    assert.equal(
      concurrent.find(({ status }) => status === 'rejected').reason.actual,
      409,
    );
    const first = (await route(admin, 'GET', itinerary)).itinerary[0];
    assert.equal(first.distanceKm, '7.25');
    const { day: second } = await route(admin, 'POST', itinerary, dayTwo, 201);
    await route(admin, 'PATCH', itinerary + '/' + second.id, {
      title: 'Updated camp',
    });
    await route(
      admin,
      'PATCH',
      itinerary + '/' + second.id,
      { dayNumber: 1 },
      409,
    );
    await route(
      admin,
      'PATCH',
      itinerary + '/order',
      { ids: [first.id, first.id] },
      400,
    );
    await route(
      admin,
      'PATCH',
      itinerary + '/order',
      { ids: [first.id, randomUUID()] },
      400,
    );
    const reversed = (
      await route(admin, 'PATCH', itinerary + '/order', {
        ids: [second.id, first.id],
      })
    ).itinerary;
    assert.deepEqual(
      reversed.map(({ id, dayNumber }) => [id, dayNumber]),
      [
        [second.id, 1],
        [first.id, 2],
      ],
    );
    await route(admin, 'DELETE', itinerary + '/' + first.id, undefined, 204);
    await route(
      admin,
      'PATCH',
      draftPath + '/status',
      { status: 'PUBLISHED' },
      409,
    );
    await route(admin, 'PUT', itinerary, { days: [dayOne, dayOne] }, 400);
    await route(admin, 'PUT', itinerary, { days: [dayTwo, dayOne] });

    const gallery = draftPath + '/images';
    await route(
      admin,
      'POST',
      gallery,
      { imageUrl: 'javascript:alert(1)' },
      400,
    );
    await route(
      admin,
      'POST',
      gallery,
      { imageUrl: 'https://user:pass@example.test/a.png' },
      400,
    );
    const { image: cover } = await route(
      admin,
      'POST',
      gallery,
      { imageUrl: 'https://example.test/ridge.jpg' },
      201,
    );
    const { image: camp } = await route(
      admin,
      'POST',
      gallery,
      { imageUrl: 'https://example.test/camp.jpg' },
      201,
    );
    await route(admin, 'PATCH', gallery + '/' + camp.id, {
      caption: 'Ridge camp',
    });
    const orderedImages = await route(admin, 'PATCH', gallery + '/order', {
      ids: [camp.id, cover.id],
    });
    assert.deepEqual(
      orderedImages.images.map(({ id }) => id),
      [camp.id, cover.id],
    );
    assert.deepEqual(
      (await route(admin, 'GET', gallery)).images.map(
        ({ sortOrder }) => sortOrder,
      ),
      [1, 2],
    );
    const { image: spare } = await route(
      admin,
      'POST',
      gallery,
      { imageUrl: 'https://example.test/spare.jpg' },
      201,
    );
    await route(admin, 'DELETE', gallery + '/' + spare.id, undefined, 204);

    const { package: published } = await route(
      admin,
      'PATCH',
      draftPath + '/status',
      { status: 'PUBLISHED' },
    );
    assert.ok(published.publishedAt);
    assert.equal(
      (
        await route(
          admin,
          'GET',
          '/admin/packages?status=PUBLISHED&isFeatured=true&search=Ridge',
        )
      ).total,
      1,
    );
    await route(admin, 'PATCH', draftPath, { durationDays: 1 }, 409);
    await route(
      admin,
      'PATCH',
      draftPath,
      { destinationId: hiddenDestination.id },
      409,
    );
    await route(admin, 'PUT', itinerary, { days: [dayOne] }, 409);
    await route(
      admin,
      'DELETE',
      itinerary + '/' + (await route(admin, 'GET', itinerary)).itinerary[0].id,
      undefined,
      409,
    );
    await route(admin, 'PUT', itinerary, {
      days: [dayOne, { ...dayTwo, title: 'Final camp' }],
    });

    const filter =
      '?destination=annapurna-region&type=TREKKING&difficulty=MODERATE&minDurationDays=2&maxDurationDays=3&sortBy=durationDays&direction=asc&limit=1';
    assert.equal(
      (await route(visitor, 'GET', '/packages' + filter)).packages[0].slug,
      draft.slug,
    );
    assert.equal(
      (
        await route(
          visitor,
          'GET',
          '/packages' + filter.replace('limit=1', 'limit=1&offset=1'),
        )
      ).packages.length,
      0,
    );
    assert.equal(
      (await route(visitor, 'GET', '/packages?maxDurationDays=1')).total,
      0,
    );
    assert.equal((await route(visitor, 'GET', '/packages?type=TOUR')).total, 0);
    assert.equal(
      (await route(visitor, 'GET', '/packages?difficulty=DIFFICULT')).total,
      0,
    );
    await route(
      visitor,
      'GET',
      '/packages?minDurationDays=5&maxDurationDays=3',
      undefined,
      400,
    );
    await route(visitor, 'GET', '/packages?status=DRAFT', undefined, 400);
    const detail = (await route(guide, 'GET', '/packages/' + draft.slug))
      .package;
    assert.equal(Object.hasOwn(detail, 'status'), false);
    assert.equal(Object.hasOwn(detail, 'destinationId'), false);
    assert.deepEqual(
      detail.itinerary.map(({ title }) => title),
      ['First camp', 'Final camp'],
    );
    assert.equal(Object.hasOwn(detail.itinerary[0], 'packageId'), false);
    assert.deepEqual(
      detail.images.map(({ imageUrl }) => imageUrl),
      [camp.imageUrl, cover.imageUrl],
    );
    assert.equal((await route(visitor, 'GET', '/packages/featured')).total, 1);

    const destinationStatus =
      '/admin/destinations/' + destination.id + '/status';
    await route(admin, 'PATCH', destinationStatus, { isActive: false });
    assert.equal((await route(visitor, 'GET', '/destinations')).total, 0);
    assert.equal((await route(visitor, 'GET', '/packages')).total, 0);
    assert.equal((await route(visitor, 'GET', '/packages/featured')).total, 0);
    await route(visitor, 'GET', '/packages/' + draft.slug, undefined, 404);
    await route(admin, 'PATCH', destinationStatus, { isActive: true });
    assert.equal((await route(visitor, 'GET', '/packages')).total, 1);

    await route(admin, 'PATCH', draftPath + '/status', { status: 'DRAFT' });
    await route(visitor, 'GET', '/packages/' + draft.slug, undefined, 404);
    await route(admin, 'PATCH', draftPath + '/status', { status: 'PUBLISHED' });
    await route(admin, 'PATCH', draftPath + '/status', { status: 'ARCHIVED' });
    assert.equal((await route(visitor, 'GET', '/packages')).total, 0);
    assert.equal((await route(visitor, 'GET', '/packages/featured')).total, 0);
    await route(visitor, 'GET', '/packages/' + draft.slug, undefined, 404);
    await route(
      admin,
      'PATCH',
      draftPath + '/status',
      { status: 'PUBLISHED' },
      409,
    );
    await route(admin, 'PATCH', draftPath, { summary: 'Archived edit' }, 409);
    const archived = (await route(admin, 'GET', draftPath)).package;
    assert.equal(archived.status, 'ARCHIVED');
    assert.equal(archived.itinerary.length, 2);
    assert.equal(archived.images.length, 2);
  } finally {
    await app.close();
    await db.$disconnect();
  }
});
