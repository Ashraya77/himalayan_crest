const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { mkdtemp, rm, readdir } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');
const sharp = require('sharp');
const { browser, origin, webOrigin } = require('./auth-http-client.cjs');
const { createRoleFixtures } = require('./role-fixtures.cjs');
const {
  createDatabase,
} = require('../dist/src/auth/providers/auth-database.provider.js');
const { createApp } = require('../dist/src/main.js');

test('CMS publication, media processing and catalog reference integrity through Nest HTTP', async () => {
  const url = process.env.CONTENT_TEST_DATABASE_URL;
  assert.ok(url && new URL(url).pathname.endsWith('_test'));
  const secret = randomBytes(32).toString('hex');
  const dir = await mkdtemp(join(tmpdir(), 'crest-media-'));
  Object.assign(process.env, {
    DATABASE_URL: url,
    BETTER_AUTH_SECRET: secret,
    BETTER_AUTH_URL: origin,
    BETTER_AUTH_TRUSTED_ORIGINS: webOrigin,
    NODE_ENV: 'test',
    MEDIA_DIRECTORY: dir,
    MEDIA_MAX_BYTES: '2048',
    MEDIA_MAX_DIMENSION: '64',
  });
  const db = createDatabase(url);
  const app = await createApp();
  try {
    assert.equal(await db.user.count(), 0);
    await app.listen(0, '127.0.0.1');
    const port = app.getHttpServer().address().port;
    const base = 'http://127.0.0.1:' + port;
    const visitor = browser(port);
    const { admin, technical, guides } = await createRoleFixtures(
      db,
      port,
      secret,
    );
    const guide = guides[0].client;
    const request = (client, method, path, input, status = 200) =>
      client.request('/api/v1' + path, input, status, {}, method);
    const manage = (method, path, input, status) =>
      request(admin, method, '/admin/content' + path, input, status);
    const publicContent = (path, status) =>
      request(visitor, 'GET', '/content' + path, undefined, status);
    const media = (method, path, input, status) =>
      request(admin, method, '/admin/media' + path, input, status);
    const upload = async (
      client,
      bytes,
      filename,
      status,
      requestOrigin = webOrigin,
    ) => {
      const form = new FormData();
      form.append(
        'file',
        new Blob([bytes], { type: 'application/octet-stream' }),
        filename,
      );
      const response = await fetch(base + '/api/v1/admin/media', {
        method: 'POST',
        body: form,
        headers: { cookie: client.cookieHeader(), origin: requestOrigin },
      });
      const body = await response.json();
      assert.equal(response.status, status, JSON.stringify(body));
      return body;
    };
    for (const [person, expected] of [
      [visitor, 401],
      [technical, 403],
      [guide, 403],
    ]) {
      await request(person, 'GET', '/admin/media', undefined, expected);
      await request(person, 'GET', '/admin/content/blog', undefined, expected);
    }
    const bytes = await sharp({
      create: { width: 24, height: 16, channels: 3, background: 'seagreen' },
    })
      .png()
      .toBuffer();
    await upload(visitor, bytes, 'photo.png', 401);
    await upload(guide, bytes, 'photo.png', 403);
    await upload(
      admin,
      bytes,
      'photo.png',
      403,
      'https://untrusted.example.test',
    );
    await upload(admin, Buffer.from('<svg></svg>'), 'photo.svg', 400);
    await upload(admin, Buffer.from('invalid'), 'photo.jpg', 400);
    await upload(admin, Buffer.alloc(2049), 'big.png', 413);
    await upload(admin, bytes, '../unsafe.png', 400);
    const giant = await sharp({
      create: { width: 65, height: 1, channels: 3, background: 'red' },
    })
      .png()
      .toBuffer();
    await upload(admin, giant, 'dimensions.png', 400);
    const item = (await upload(admin, bytes, 'trail.png', 201)).media;
    assert.equal(item.mimeType, 'image/png');
    assert.equal(item.width, 24);
    assert.equal(Object.hasOwn(item, 'storageKey'), false);
    const webp = await sharp(bytes).webp().toBuffer();
    const extra = (await upload(admin, webp, 'trail.png', 201)).media;
    assert.notEqual(item.id, extra.id);
    assert.equal(extra.mimeType, 'image/webp');
    const fetched = await fetch(base + item.url);
    assert.equal(fetched.status, 200);
    assert.equal(fetched.headers.get('content-type'), 'image/png');
    assert.equal(fetched.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(
      (await sharp(Buffer.from(await fetched.arrayBuffer())).metadata()).width,
      24,
    );
    await media('PATCH', '/' + item.id, {
      altText: 'Green hills',
      caption: 'Foothills',
    });
    assert.equal((await media('GET', '?search=foothills')).total, 1);
    await media('DELETE', '/' + extra.id, undefined, 204);
    assert.equal((await fetch(base + extra.url)).status, 404);
    assert.equal((await readdir(dir)).length, 1);

    const { destination } = await request(
      admin,
      'POST',
      '/admin/destinations',
      { name: 'Ridge', slug: 'ridge', coverImageUrl: item.url },
      201,
    );
    const { package: pkg } = await request(
      admin,
      'POST',
      '/admin/packages',
      {
        destinationId: destination.id,
        title: 'Ridge Trek',
        slug: 'ridge-trek',
        summary: 'Day trek',
        description: 'Walking',
        type: 'DAY_HIKE',
        difficulty: 'EASY',
        durationDays: 1,
        startingPrice: '2000',
        currency: 'NPR',
        coverImageUrl: item.url,
      },
      201,
    );
    await request(
      admin,
      'POST',
      '/admin/packages/' + pkg.id + '/images',
      { imageUrl: base + item.url },
      201,
    );
    assert.equal(
      await db.packageImage.count({ where: { mediaId: item.id } }),
      1,
    );
    await media('DELETE', '/' + item.id, undefined, 409);

    const postBody = {
      title: 'Trail notes',
      slug: 'trail-notes',
      excerpt: 'Ridge route',
      content: 'A walk through the hills.',
      coverMediaId: item.id,
      isFeatured: true,
    };
    await manage(
      'POST',
      '/blog',
      { ...postBody, content: '<script>alert(1)</script>' },
      400,
    );
    const { post } = await manage('POST', '/blog', postBody, 201);
    await manage('POST', '/blog', postBody, 409);
    await publicContent('/blog/trail-notes', 404);
    await manage('PATCH', '/blog/' + post.id + '/status', {
      status: 'PUBLISHED',
    });
    assert.equal((await publicContent('/blog/featured?search=ridge')).total, 1);
    assert.equal(
      (await publicContent('/blog/trail-notes')).post.contentFormat,
      'plain-text',
    );
    await manage('PATCH', '/blog/' + post.id + '/status', {
      status: 'ARCHIVED',
    });
    await publicContent('/blog/trail-notes', 404);

    const review = {
      customerName: 'Fixture reviewer',
      country: 'NP',
      rating: 5,
      review: 'Good communication.',
      mediaId: item.id,
    };
    await manage('POST', '/testimonials', { ...review, rating: 6 }, 400);
    await manage(
      'POST',
      '/testimonials',
      { ...review, sourceUrl: 'javascript:alert(1)' },
      400,
    );
    const { testimonial } = await manage('POST', '/testimonials', review, 201);
    assert.equal((await publicContent('/testimonials')).total, 0);
    await manage('PATCH', '/testimonials/' + testimonial.id, {
      isPublished: true,
      isFeatured: true,
    });
    assert.equal((await publicContent('/testimonials?featured=true')).total, 1);

    const faq1 = (
      await manage(
        'POST',
        '/faqs',
        { question: 'Meet where?', answer: 'Trailhead', isActive: true },
        201,
      )
    ).faq;
    const faq2 = (
      await manage(
        'POST',
        '/faqs',
        { question: 'How long?', answer: 'One day', isActive: true },
        201,
      )
    ).faq;
    const faq3 = (
      await manage(
        'POST',
        '/faqs',
        {
          question: 'Packing list?',
          answer: 'Water',
          packageId: pkg.id,
          isActive: true,
        },
        201,
      )
    ).faq;
    await manage('POST', '/faqs/reorder', { ids: [faq2.id, faq3.id] }, 404);
    await manage('POST', '/faqs/reorder', { ids: [faq2.id, faq1.id] }, 204);
    assert.deepEqual(
      (await publicContent('/faqs')).faqs.map((row) => row.id),
      [faq2.id, faq1.id],
    );
    assert.equal((await publicContent('/packages/ridge-trek/faqs')).total, 0);
    await request(
      admin,
      'POST',
      '/admin/packages/' + pkg.id + '/itinerary',
      { dayNumber: 1, title: 'Walk', description: 'Walk up the ridge.' },
      201,
    );
    await request(admin, 'PATCH', '/admin/packages/' + pkg.id + '/status', {
      status: 'PUBLISHED',
    });
    assert.equal((await publicContent('/packages/ridge-trek/faqs')).total, 1);
    await manage('PATCH', '/faqs/' + faq3.id, { isActive: false });
    assert.equal((await publicContent('/packages/ridge-trek/faqs')).total, 0);

    assert.equal((await publicContent('/business-profile')).profile, null);
    await manage(
      'PUT',
      '/business-profile',
      {
        name: 'Himalayan Crest',
        email: 'invalid',
        phones: ['bad'],
        latitude: 95,
      },
      400,
    );
    await manage('PUT', '/business-profile', {
      name: 'Himalayan Crest',
      email: 'public@example.test',
      phones: ['+9779800000001'],
      socialLinks: [{ platform: 'Instagram', url: 'https://example.test/hc' }],
      latitude: 27.7,
      longitude: 85.3,
    });
    assert.equal(
      (await publicContent('/business-profile')).profile.email,
      'public@example.test',
    );
    const docs = await visitor.request('/api/docs-json', undefined, 200);
    assert.ok(
      docs.paths['/api/v1/admin/media'].post.requestBody.content[
        'multipart/form-data'
      ],
    );
  } finally {
    await app.close();
    await db.$disconnect();
    await rm(dir, { recursive: true, force: true });
  }
});
