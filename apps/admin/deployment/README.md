# cPanel deployment

Serve the admin's static export from an HTTPS Apache document root. Keep the existing NestJS API in the hosting plan's Node.js runner and MariaDB on the hosting plan. The admin makes credentialed requests directly to the API. Apache serves the same session-check shell for every role, and NestJS authorizes each request for records or writes.

## Build off-host

Use Node.js 22.22.2 or later within the Node 22 line and npm 10.9.9. A clean checkout needs workspace build dependencies and the generated Prisma client for contract checks. Set only the public HTTPS API origin on the admin build.

```bash
npm ci
npm exec -w apps/api -- prisma generate --config prisma7.config.ts
npm run api:check -w apps/admin
npm run check-types -w apps/admin
npm run lint -w apps/admin
npm test -w apps/admin
NEXT_PUBLIC_API_URL=https://api.example.com npm run build -w apps/admin
npm run build:measure -w apps/admin
```

Use the contents of `apps/admin/out/` as the release artifact. Include `index.html`, `404.html`, `_next/`, the exported text files, and public assets. A build embeds `NEXT_PUBLIC_API_URL`, so rebuild when the API origin changes. The browser accepts an origin with or without the existing `/api/v1` suffix. An unset value uses the same origin outside localhost. The frontend requires no server secrets, npm install, or production start command.

For a local preview after building, run `npm start -w apps/admin`. The preview binds to loopback. To run the isolated browser suite against the export, install Playwright Chromium with `npm exec -w apps/admin -- playwright install chromium` and run `ADMIN_TEST_EXPORT=1 npm run test:e2e -w apps/admin`. The browser suite intercepts API requests. [Next.js static export](https://nextjs.org/docs/app/guides/static-exports)

## Configure the API and domains

- Use separate HTTPS origins on the same site, such as `admin.example.com` and `api.example.com`.
- Set `NODE_ENV=production`, `BETTER_AUTH_URL=https://api.example.com`, and `BETTER_AUTH_TRUSTED_ORIGINS` to the exact approved origins, including `https://admin.example.com`. Keep any existing public-web origin the API needs. NestJS uses that list for credentialed CORS. Preserve the API's host-only, secure, HTTP-only Better Auth cookies and the existing origin checks. [Better Auth cookies](https://better-auth.com/docs/concepts/cookies)
- Set `DATABASE_URL`, a persistent `BETTER_AUTH_SECRET`, and the persistent `MEDIA_DIRECTORY` in the Node.js runner environment. Supply `PORT`, `HOST`, and `TRUSTED_PROXY_IPS` per the provider's runner and trusted proxy topology. The [API deployment instructions](../../api/README.md#api-contract-and-deployment) describe Prisma migration and media handling.
- Build the API off-host with `npm run build -w apps/api` after generating Prisma. Package its `dist/`, workspace manifests, and root lockfile in their workspace layout. On the target runtime, install API production dependencies with `npm ci --omit=dev -w @himalayan-crest/api --include-workspace-root=false`. Native dependencies must match the host's operating system and Node ABI. Start the API with `npm run start:prod -w apps/api` or have the provider configure the equivalent direct command `node dist/src/main.js` from `apps/api`. If the plan exposes only a Passenger startup-file form, verify with the provider that its entry configuration launches the existing NestJS bootstrap and forwards the external scheme and host. [cPanel Application Manager](https://docs.cpanel.net/cpanel/software/application-manager/)

The API is the only application process required for the admin deployment. The existing Docker configuration can continue to serve local development.

## Publish the static release

1. Deploy and verify the matching API first. Check `/api/v1/health/live` and `/api/v1/health/ready`.
2. In cPanel, use the admin subdomain's Apache document root. Upload all files from `out/` to that root and install [apache.htaccess](apache.htaccess) as `.htaccess` when the host allows these directives. `DirectoryIndex` and `ErrorDocument` can also be configured by the provider. No application route rewrite is required because filtered views use the root path and its query string. [Apache ErrorDocument](https://httpd.apache.org/docs/2.4/mod/core.html#errordocument)
3. Stage the full artifact before switching it live. Where the host requires an in-place upload, upload new `_next/static/` files before replacing HTML and exported text files. Keep the previous release and its hashed assets available during the rollout.
4. Check the root, a refreshed URL such as `/?view=Bookings&filter=PENDING`, an unknown URL returning HTTP 404, and the linked CSS and JavaScript. Use a designated smoke-test account and record to check login, logout, session expiry, role denial, and an authorized write. In the browser network panel verify the configured API origin, credentialed responses, and exact CORS origin. Confirm the normal API process is the only Node.js process needed for these workflows.

## Roll back

Restore the previous complete frontend artifact and the matching Apache configuration, including its HTML, exported text files, and hashed assets. Purge cached HTML at the edge if the hosting plan adds a cache. If the API changed in the same release, follow the existing API rollback process and restore a compatible frontend/backend pair. Recheck readiness, sign-in, a filtered view refresh, and logout. This admin release does not require a database migration.
