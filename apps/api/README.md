<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).

## Phase 1 authentication

Himalayan Crest uses MariaDB 10.11, Prisma 7, and Better Auth with the Admin and
TOTP plugins. TOTP is optional for all account roles. The Nest adapter protects
application routes by default. Account management uses the same Better Auth
session and origin checks as sign-in.

### Configure and start

Use Node 22.12 or newer in the Node 22 series and npm 10. Add the missing
settings from `apps/api/.env.example` to the existing `apps/api/.env` or use
deployment environment variables.

| Setting | Value |
| --- | --- |
| `DATABASE_URL` | Existing MariaDB connection URL with the `mysql://` scheme |
| `BETTER_AUTH_SECRET` | Persistent secret from `openssl rand -base64 32`. Supply it through the deployment secret store |
| `BETTER_AUTH_URL` | Public API origin with no path. Use HTTPS in production |
| `FRONTEND_URL` | Single trusted frontend origin. Use HTTPS in production |
| `BETTER_AUTH_TRUSTED_ORIGINS` | Optional comma-separated allowlist that overrides `FRONTEND_URL`. An explicit empty value permits only the API origin |
| `NODE_ENV` | `development`, `test`, or `production` |
| `PORT` | Defaults to `4000` |
| `SHADOW_DATABASE_URL` | Optional separate database used by `prisma migrate dev` |

Local development uses `http://localhost:4000` for the API and Better Auth.
Set `BETTER_AUTH_TRUSTED_ORIGINS` to
`http://localhost:3000,http://localhost:3001` to allow requests from the public
site and admin frontend, respectively. MariaDB listens on `127.0.0.1:3306`.

From the repository root, run `npm ci`. To start the existing local MariaDB
container, run `npm run db:up`. Use the following commands for the API:

```bash
cd apps/api
npm exec -- prisma validate --config prisma7.config.ts
npm exec -- prisma migrate status --config prisma7.config.ts
npm exec -- prisma migrate deploy --config prisma7.config.ts
npm exec -- prisma generate --config prisma7.config.ts
npm run build
npm run start:prod
```

On a fresh database, `migrate deploy` records the baseline and creates
`users`, `accounts`, `sessions`, `verifications`, `two_factor`,
`auth_rate_limits`, and `account_audit`.

If the target has existing tables and no Prisma migration history, back it up
and verify that none of those authentication table names are already in use.
Record the no-op baseline before deploying the auth migration:

```bash
npm exec -- prisma migrate resolve --config prisma7.config.ts --applied 20261208000000_existing_database_baseline
npm exec -- prisma migrate deploy --config prisma7.config.ts
```

If the target already has a Prisma migration history or uses any of those table
names, compare it with the repository and reconcile any differences before
deploying. MariaDB DDL commits implicitly.

### Bootstrap and infrastructure recovery

From `apps/api`, run the bootstrap from a private interactive terminal after
the migration and build:

```bash
npm run auth:bootstrap -- technical-admin@example.com "Technical Administrator"
```

Enter a new password and confirm it. No authenticator setup is required for the
Super Admin. The database enforces a single Super Admin, and repeating the
command leaves that account intact.

If the Super Admin password is unavailable, an authorized infrastructure
operator with the API deployment configuration and database access can use a
private terminal on that deployment:

```bash
npm run auth:bootstrap -- --recover technical-admin@example.com
```

Enter a new password. The command requires the existing Super Admin's exact
email, replaces the password, removes any existing TOTP enrollment, invalidates
all sessions and pending challenges, and records `SUPER_ADMIN_RECOVERED`.

### Endpoints

Auth endpoints use the `/api/v1/auth` prefix. Send JSON on POST requests,
the configured `Origin`, and cookies. Session credentials travel in HTTP-only
cookies. The examples use placeholder credentials and account IDs.

| Method and path | Example body or behavior |
| --- | --- |
| GET `/ok` | Public health check |
| POST `/sign-in/email` | `{"email":"admin@example.com","password":"<password>"}` |
| GET `/get-session` | Returns current session metadata and profile, or `null`. The profile includes `mustChangePassword` and `twoFactorEnabled` |
| POST `/sign-out` | `{}`. Revokes the current session and clears the cookie |
| POST `/revoke-sessions` | `{}`. Revokes all of the caller's sessions |
| POST `/password/change` | `{"currentPassword":"<current>","newPassword":"<new>"}`. Revokes sessions and requires a new sign-in |
| POST `/update-user` | `{"name":"Sam Rai"}` |
| POST `/two-factor/enable` | `{"password":"<password>"}`. Returns the enrollment URI and recovery codes to the account owner |
| POST `/two-factor/verify-totp` | `{"code":"123456"}`. Used for enrollment and challenged sign-in |
| POST `/two-factor/verify-backup-code` | `{"code":"<recovery-code>"}`. Completes challenged sign-in |
| POST `/two-factor/generate-backup-codes` | `{"password":"<password>"}`. Replaces the recovery codes |
| POST `/two-factor/disable` | `{"password":"<password>"}`. Available to the account owner |
| GET `/managed-accounts/list?offset=0` | Returns up to 50 accounts in the caller's scope |
| POST `/managed-accounts/create` | `{"email":"guide@example.com","fullName":"Sam Rai","password":"<optional>"}`. Accepts optional `phone`. A supplied password is not echoed. If omitted, a temporary password is returned once. Neither Admins nor Guides are forced to change their password |
| POST `/managed-accounts/update` | `{"userId":"<UUID>","isActive":false}`. Accepts `fullName`, `phone`, or `isActive`. Deactivation revokes the target's access |
| POST `/managed-accounts/recover` | `{"userId":"<UUID>"}`. Resets sessions and TOTP enrollment and returns a new temporary password once |
| POST `/managed-accounts/revoke-sessions` | `{"userId":"<UUID>"}`. Revokes the target's sessions and pending sign-in challenges |

The following Nest routes require completed account setup and the listed role.
They take no request body.

| Method and path | Required role |
| --- | --- |
| GET `/api/v1/users/me` | Any authenticated role |
| GET `/api/v1/users/access/super-admin` | `super_admin` |
| GET `/api/v1/users/access/admin` | `admin` |
| GET `/api/v1/users/access/guide` | `guide` |

Future guide business routes must also authorize the specific resource
assignment for the authenticated guide.

Account management requires a fresh session. MFA is optional. A `super_admin` manages
`admin` accounts and a business `admin` manages `guide` accounts. A `guide`
manages personal settings. The server assigns the target role. Public sign-up,
impersonation, role changes, self-service recovery, and direct Better Auth
administrative operations are disabled. Account
provisioning, deactivation, recovery, privileged session revocation, and
privileged factor changes are audited. The migration also audits role changes
made through authorized database maintenance, records the previous and new role,
and invalidates sessions and pending sign-in challenges for the account. These
database events have no application actor ID. The migration account needs
MariaDB's `TRIGGER` privilege.

Deliver temporary passwords once over an access-controlled channel. Treat TOTP
enrollment URIs and recovery codes as credentials. Keep authentication
request and response bodies out of proxy logging. Sessions are
stored in MariaDB with a fixed 24-hour expiry and HTTP-only, SameSite=Lax cookies
that use Secure in production. Keep browser frontends and API on the same
site for cookie authentication. The API applies MariaDB-backed rate limits
using the socket IP. Behind a reverse proxy, clients share the proxy's API
limit, so configure per-client throttling at the ingress.

### Manual verification

Use an HTTP client with a separate cookie jar for each account. For example,
start the bootstrap account's sign-in with:

```bash
curl -sS -c super-admin.cookies -b super-admin.cookies \
  -H 'Origin: http://localhost:4000' -H 'Content-Type: application/json' \
  --data-binary @- http://localhost:4000/api/v1/auth/sign-in/email
```

Enter the `email` and `password` JSON on standard input, then send EOF. TOTP is
optional for all roles. If enabled, sign-in requires a current code at
`/two-factor/verify-totp`. Protect the cookie files as credentials and remove
them when testing is finished.

1. As Super Admin, create an Admin. Sign in as that Admin using the supplied or generated password. Confirm that account management works without TOTP.
2. Optionally enable TOTP and verify the enrollment code. Sign out and sign in again to confirm the TOTP challenge. Disable TOTP with the account password and confirm password-only sign-in works again.
3. As Admin, create a Guide with and without a supplied password. Confirm the Guide can sign in immediately in either case, using the supplied or returned temporary password. Confirm the Guide's profile and `/api/v1/users/access/guide` work, and that the Admin access route and management operations return HTTP 403.
4. Recover or deactivate the Guide as Admin. Confirm that a separate Guide session is invalidated. Recover the Admin as Super Admin and confirm a new sign-in works without a forced password change. TOTP can be re-enabled but is not required.

### Automated checks

Use an empty disposable schema on the existing MariaDB 10.11 server with a
name ending in `_test`.
The integration test writes fixtures and audit records. Apply the migration to
that database and run the checks from `apps/api`:

```bash
DATABASE_URL="$AUTH_TEST_DATABASE_URL" SHADOW_DATABASE_URL= npm exec -- prisma migrate deploy --config prisma7.config.ts
npm run test:auth
npm run test -- --runInBand
npm run test:e2e -- --runInBand
npm run check-types
npm run lint
npm run build
```

## Phase 2 workforce management

Workforce routes are under `/api/v1/staff`. Development Swagger UI is available
at `http://localhost:4000/api/docs`, with OpenAPI JSON at `/api/docs-json`.
Use the Better Auth session cookie and a configured `Origin` on write requests.
The workforce migration adds two tables and keeps existing login records.
Apply it with the same Prisma migrate deploy command used for authentication.

### Administrator routes

| Method and path | Example body or parameters |
| --- | --- |
| POST `/staff` | `{"fullName":"Tashi Sherpa","phone":"+9779800000000","type":"GUIDE","employmentType":"FREELANCE","languages":["Nepali","English"],"expertise":["High altitude"],"yearsOfExperience":8,"dailyRate":"8500.50"}` |
| GET `/staff` | `?search=Tashi&type=GUIDE&employmentType=FREELANCE&isActive=true&offset=0&limit=25` |
| GET `/staff/:id` | Returns the profile and the derived `licenseExpired` warning |
| PATCH `/staff/:id` | `{"dailyRate":"9000.00","licenseExpiresAt":"2029-06-30","notes":"Renewal checked"}` |
| PATCH `/staff/:id/status` | `{"isActive":false}` or `{"isActive":true}` |
| POST `/staff/:id/guide-login` | `{"email":"guide@example.com","password":"<optional>"}` creates and links a login. A supplied password is not echoed; if omitted, a temporary password is returned once. Neither requires a password change. `{"userId":"<guide-user-uuid>"}` links an existing login |
| GET `/staff/:id/availability` | Lists unavailable periods |
| POST `/staff/:id/availability` | `{"startDate":"2029-02-10","endDate":"2029-02-12","reason":"Leave"}` |
| DELETE `/staff/:id/availability/:availabilityId` | Removes an unavailable period and returns HTTP 204 |

Table paths are relative to `/api/v1`. The list returns `staff`, `offset`,
`limit`, and `total`. The default limit is 25 and the maximum is 100.
Daily rates are denominated in NPR and returned as decimal strings.

Only an active Guide or Assistant Guide profile can be linked to an active
guide login. Creating a login returns a temporary password once if no password
was supplied. Password changes are optional. Linking an existing login revokes
its sessions. Guide login management and staff status changes require a fresh
admin session. Deactivation disables the linked guide login and revokes its
sessions. To restore login access, activate the staff profile first, then
reactivate the account through Better Auth's managed-account update endpoint.
Staff records are retained.

### Guide routes

| Method and path | Example body or behavior |
| --- | --- |
| GET `/staff/me` | Returns the active, linked profile for the signed-in guide |
| PATCH `/staff/me` | `{"phone":"+9779800000001","languages":["Nepali","English"]}` |
| GET `/staff/me/availability` | Lists your own unavailable periods |
| POST `/staff/me/availability` | `{"startDate":"2029-02-10","endDate":"2029-02-12","reason":"Leave"}` |
| DELETE `/staff/me/availability/:availabilityId` | Removes an unavailable period belonging to your profile |

A guide may update their name, contact information, photo URL, languages,
expertise, and emergency contacts. Profile responses omit private admin notes
and the linked login ID. Super Admin retains technical administration
permissions. Workforce operations are available to business Admins and linked
Guides within the scopes above.

Unavailability uses inclusive calendar dates. Overlapping periods for the same
staff member return HTTP 409, including periods that share a start or end date.
An expired guide license produces a warning and leaves the profile accessible.

### Workforce integration test

Set `STAFF_TEST_DATABASE_URL` to an empty disposable MariaDB schema whose name
ends in `_test`, then run from `apps/api`:

```bash
DATABASE_URL="$STAFF_TEST_DATABASE_URL" SHADOW_DATABASE_URL= npm exec -- prisma migrate deploy --config prisma7.config.ts
npm run test:staff
```

## Phase 3 trekking catalog

The catalog stores destinations, reusable packages, itinerary days and gallery
references. Apply the new migration with the usual Prisma migrate deploy
command. Development Swagger UI is at `http://localhost:4000/api/docs`.
Paths below are relative to `/api/v1`.

### Public routes

| Method and path | Behavior |
| --- | --- |
| GET `/destinations` | List active destinations. Example `?search=Annapurna&sortBy=name&direction=asc&limit=25` |
| GET `/packages` | List visible packages. Example `?destination=annapurna&type=TREKKING&difficulty=MODERATE&minDurationDays=2&maxDurationDays=10` |
| GET `/packages/featured` | Same filters as `/packages`, restricted to featured packages |
| GET `/packages/:slug` | Read a visible package with numbered itinerary days and ordered gallery images |

Public package responses require both `PUBLISHED` status and an active
destination. Deactivating a destination hides its packages immediately while
preserving their statuses. Draft, archived and inactive-destination package
details return HTTP 404. Lists return `offset`, `limit`, and `total` with
the results. The default limit is 25 and the maximum is 100. Package sorting
uses `title`, `durationDays`, `createdAt`, or `publishedAt`.

### Administrator routes

Send the Better Auth session cookie and a trusted `Origin` for writes. Only
the `admin` role can manage the catalog. Guides, Super Admins, and anonymous
visitors can read the public catalog.

| Method and path | Example body or parameters |
| --- | --- |
| POST `/admin/destinations` | `{"name":"Annapurna","slug":"annapurna","description":"Central Nepal trekking region"}` |
| GET `/admin/destinations` | `?isActive=true&search=Annapurna&offset=0&limit=25` |
| GET `/admin/destinations/:id` | Destination by ID |
| PATCH `/admin/destinations/:id` | `{"coverImageUrl":"https://example.com/annapurna.jpg"}` |
| PATCH `/admin/destinations/:id/status` | `{"isActive":false}` |
| POST `/admin/packages` | Draft package payload below |
| GET `/admin/packages` | `?status=DRAFT&destinationId=<uuid>&sortBy=createdAt&direction=desc` |
| GET `/admin/packages/:id` | Package, itinerary, and gallery by ID |
| PATCH `/admin/packages/:id` | `{"startingPrice":"34000.00","maxGroupSize":8}` |
| PATCH `/admin/packages/:id/status` | `{"status":"PUBLISHED"}`, `{"status":"DRAFT"}` to unpublish, or `{"status":"ARCHIVED"}` |
| PATCH `/admin/packages/:id/featured` | `{"isFeatured":true}` |
| GET `/admin/packages/:id/itinerary` | List days in number order |
| POST `/admin/packages/:id/itinerary` | `{"dayNumber":1,"title":"Approach","description":"Walk to the first lodge.","meals":["Lunch"]}` |
| PATCH `/admin/packages/:id/itinerary/:dayId` | `{"walkingDurationMinutes":180,"distanceKm":"7.250"}` |
| DELETE `/admin/packages/:id/itinerary/:dayId` | Remove a draft itinerary day |
| PATCH `/admin/packages/:id/itinerary/order` | `{"ids":["<day-two-uuid>","<day-one-uuid>"]}` |
| PUT `/admin/packages/:id/itinerary` | `{"days":[{"dayNumber":1,"title":"Approach","description":"Walk to the first lodge."}]}` |
| GET `/admin/packages/:id/images` | List gallery images in order |
| POST `/admin/packages/:id/images` | `{"imageUrl":"https://example.com/ridge.jpg","altText":"Annapurna ridge"}` |
| PATCH `/admin/packages/:id/images/:imageId` | `{"caption":"View from the lodge"}` |
| PATCH `/admin/packages/:id/images/order` | `{"ids":["<second-image-uuid>","<first-image-uuid>"]}` |
| DELETE `/admin/packages/:id/images/:imageId` | Remove the image reference |

Example draft package body:

```json
{
  "destinationId": "<destination-uuid>",
  "title": "Annapurna Ridge",
  "slug": "annapurna-ridge",
  "summary": "A two-day trek in the Annapurna foothills.",
  "description": "Walk between ridge villages and stay at a local lodge.",
  "type": "TREKKING",
  "difficulty": "MODERATE",
  "durationDays": 2,
  "startingPrice": "32000.00",
  "currency": "NPR",
  "minGroupSize": 2,
  "maxGroupSize": 8,
  "bestMonths": [3, 4, 10],
  "highlights": ["Ridge views"],
  "inclusions": ["Local guide"],
  "exclusions": ["Flights"]
}
```

Slugs are normalized to lowercase with hyphens. The package slug `featured`
is reserved for the listing route. Prices and distances are stored as Decimal
and returned as strings. Package currencies use the active ISO 4217
list published by [SIX](https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html).

Publish a package after supplying its required content, choosing an active
destination, and numbering its itinerary from 1 through `durationDays`
without gaps. Individual day additions, deletions, and duration changes
require a draft. Published packages permit an atomic itinerary replacement
when it remains complete. Reorder requests must supply every existing item ID
exactly once. Archived packages remain available to administrators as
read-only records.

### Catalog integration test

Set `CATALOG_TEST_DATABASE_URL` to an empty disposable MariaDB schema whose
name ends in `_test`, then run from `apps/api`:

```bash
DATABASE_URL="$CATALOG_TEST_DATABASE_URL" SHADOW_DATABASE_URL= npm exec -- prisma migrate deploy --config prisma7.config.ts
npm run test:catalog
```

## Phase 4 customers, inquiries and reservations

Paths below are relative to `/api/v1`. Development Swagger is at
`http://localhost:4000/api/docs`. Admin routes require a business Admin's
Better Auth session cookie and a trusted `Origin` on writes. Customer,
inquiry and traveler responses from those routes use `Cache-Control: no-store`.

### Submit a website inquiry

`POST /inquiries` accepts JSON up to 8 KiB from a trusted origin. Send a name
and an email address or phone number. A selected package must be publicly
visible. Each API process allows five submissions per socket IP in a
ten-minute window and returns `429` with `Retry-After` above that limit.
Requests with unsupported media types or oversized bodies return `415` or
`413`, respectively.

```json
{
  "fullName": "Sample Customer",
  "email": "customer@example.com",
  "packageId": "<package-uuid>",
  "preferredStartDate": "2030-10-12",
  "groupSize": 4,
  "message": "Can we start from Pokhara?"
}
```

The response is HTTP 201 with `{"received":true}`. The server sets the source
to `WEBSITE` and the status to `NEW`.

### Admin endpoints

| Method and path | Example body or query |
| --- | --- |
| POST `/admin/customers` | `{"fullName":"Sample Customer","email":"customer@example.com","nationality":"NP"}` |
| GET `/admin/customers` | `?search=Sample&isActive=true&offset=0&limit=25` |
| GET or PATCH `/admin/customers/:id` | PATCH body `{"phone":"+9779800000000","preferredLanguage":"Nepali"}` |
| PATCH `/admin/customers/:id/status` | `{"isActive":false}` |
| GET `/admin/customers/:id/inquiries`, `/admin/customers/:id/bookings` | Paginated customer history using `offset` and `limit` |
| POST `/admin/inquiries` | `{"fullName":"Sample Customer","phone":"+9779800000000","source":"WHATSAPP"}` |
| GET `/admin/inquiries` | `?source=WHATSAPP&status=CONTACTED&followUpDate=2030-09-15`. Also accepts `packageId` and `search` |
| GET or PATCH `/admin/inquiries/:id` | PATCH body `{"customerId":"<uuid>","quotedAmount":"48000.00","quotedCurrency":"NPR","nextFollowUpAt":"2030-09-15T09:00:00+05:45"}` |
| PATCH `/admin/inquiries/:id/status` | `{"status":"CONTACTED"}` |
| POST `/admin/inquiries/:id/convert` | Booking terms below, with an optional explicit `customerId` or `packageId` |
| POST `/admin/bookings` | Booking terms below plus `customerId`, `packageId`, and `source` |
| GET `/admin/bookings` | `?status=PENDING&startFrom=2030-10-01&startTo=2030-10-31&limit=25`. Also accepts `source`, `customerId`, `packageId`, and `search` |
| GET or PATCH `/admin/bookings/:id` | PATCH body `{"specialRequests":"Meet in Pokhara"}` |
| POST `/admin/bookings/:id/confirm` | No body |
| POST `/admin/bookings/:id/cancel` | `{"reason":"Customer requested cancellation"}` |
| GET or POST `/admin/bookings/:id/travelers` | POST body `{"fullName":"Sample Traveler","nationality":"NP"}` |
| PATCH or DELETE `/admin/bookings/:id/travelers/:travelerId` | PATCH body `{"dietaryRequirements":"Vegetarian"}`. DELETE returns HTTP 204 |

Booking terms example:

```json
{
  "startDate": "2030-10-12",
  "endDate": "2030-10-16",
  "groupSize": 4,
  "totalAmount": "48000.00",
  "currency": "NPR"
}
```

Conversion accepts open inquiries and uses the already linked customer, an
explicitly selected customer, or a newly created customer from the inquiry
contact. It uses the requested package unless the Admin selects another one.
The booking inherits the inquiry source. Customer linking, booking creation,
and the `CONVERTED` status commit together. A second conversion returns
`409`. Use the status endpoint to close an inquiry, mark it lost, or reopen a
closed or lost inquiry as `NEW`. Converted inquiries are read-only. Follow-up
date filtering uses UTC calendar days.

New bookings require an active customer and a package that is neither
archived nor attached to an inactive destination. A booking stores a
reference, the agreed Decimal total and currency, and a package title
snapshot. Pending bookings can be edited, confirmed, or cancelled. Confirmed
bookings can receive traveler details and updates to notes or special
requests. Their agreed dates, price, and group size are fixed. Cancelled and
completed bookings are retained as read-only records. Completion is reserved
for the trip workflow. Traveler records can be added, edited, or removed on
pending and confirmed bookings. Concurrent changes enforce the agreed group
size.

### Reservations integration test

Set `RESERVATIONS_TEST_DATABASE_URL` to an empty disposable MariaDB schema
whose name ends in `_test`, then run from `apps/api`:

```bash
DATABASE_URL="$RESERVATIONS_TEST_DATABASE_URL" SHADOW_DATABASE_URL= npm exec -- prisma migrate deploy --config prisma7.config.ts
npm run test:reservations
```

## Trips and staff assignments

A trip is a scheduled departure for one trekking package. Confirmed bookings
can link to one trip, and staff assignments link the trip to workforce
profiles. Apply migration `20261209000005_trips` using the existing Prisma
migrate deploy command. It adds a nullable trip link to bookings. Existing
reservations keep their dates, terms and status.

### Admin routes

All routes below use the `/api/v1/admin/trips` base path, an authenticated
Admin session and a trusted origin for writes. Development Swagger is at
`/api/docs`.

| Method and path | Body or parameters |
| --- | --- |
| POST `/` | Trip creation JSON below |
| GET `/` | `offset`, `limit`, `packageId`, `status`, `type`, `staffMemberId`, `from`, `to` |
| GET `/:id` | Trip details and agreed totals |
| PATCH `/:id` | E.g. `{"notes":"Meet at the trailhead"}` or an `itinerarySnapshot` array of package itinerary day objects |
| GET `/:id/bookings` | Linked bookings |
| POST `/:id/bookings` | `{"bookingId":"<booking UUID>"}` |
| DELETE `/:id/bookings/:bookingId` | Detach, returns HTTP 204 |
| GET `/:id/manifest` | Combined traveler manifest |
| GET `/:id/eligible-staff` | Required `role`, optional `startDate`, `endDate`, `offset`, `limit`. Dates default to trip dates |
| GET `/:id/assignments` | Roster, agreed compensation, and active credential issues |
| POST `/:id/assignments` | Assignment creation JSON below |
| PATCH `/:id/assignments/:assignmentId` | E.g. `{"dailyRate":"5200.00","allowance":"500.00"}` |
| POST `/:id/assignments/:assignmentId/cancel` | No body |
| POST `/:id/confirm`, `/:id/start`, `/:id/complete` | No body |
| POST `/:id/cancel` | `{"reason":"Trail closed"}` |

Trip creation for a package with a two-day itinerary

```json
{
  "packageId": "<package UUID>",
  "title": "Annapurna Ridge departure",
  "type": "GROUP",
  "startDate": "2032-06-01",
  "endDate": "2032-06-02",
  "capacity": 8
}
```

Assignment creation

```json
{
  "staffMemberId": "<staff UUID>",
  "role": "LEAD_GUIDE",
  "startDate": "2032-06-01",
  "endDate": "2032-06-02",
  "payableDays": 2,
  "allowance": "500.00"
}
```

Omit `dailyRate` to use the staff profile rate. Include it when no profile rate
is set or a different rate has been agreed. The assignment stores its own
NPR rate, payable days and allowance. Changing agreed terms on an accepted
assignment requires the guide to accept again.

A trip starts as `PLANNED`. Create it from a complete package itinerary with
one day per inclusive trip date. While planned, an Admin can customize its
snapshot with consecutive day numbers starting at 1. Later catalog edits
leave the snapshot unchanged. Structure locks on confirmation. Trip notes,
booking links and the roster remain editable until departure.

Attachments require the same package and exact agreed booking dates. Private
trips accept one confirmed booking. Group trips can take multiple confirmed
bookings within capacity. Occupancy uses booked group sizes. Agreed booking
totals are reported separately by currency. Staff compensation is the sum
of daily rate × payable days + allowance in NPR.

Confirmation requires a confirmed booking and an eligible lead guide covering
the whole trip. Starting rechecks the roster, credentials, capacity and the
traveler count for each confirmed booking. During departure, booking and
manifest edits are frozen. Completion atomically completes the trip, its
confirmed bookings and its active assignments. Cancelling a planned or
confirmed trip cancels its active assignments and preserves its reservations
for explicit resolution. To reassign a confirmed booking, detach it from the
cancelled trip and attach it to the replacement trip.

Assignment dates are inclusive. New assignments require active, compatible
staff. Guide licenses must be current and valid through the assignment end
date. A staff member cannot hold overlapping active assignments or be
assigned twice to one trip, and a trip can have one active lead guide.
Scheduling uses a trip-row lock followed by staff-row locks in ID order
when needed. Workforce unavailability checks use the same staff-row lock,
so concurrent writes cannot create conflicts.

### Guide routes

These routes use the `/api/v1/guide` base path and an authenticated Guide with
an active linked workforce profile.

| Method and path | Body or parameters |
| --- | --- |
| GET `/assignments` | `period=upcoming\|current\|historical`, `offset`, `limit` |
| POST `/assignments/:id/accept` | No body |
| GET `/assignments/:id/compensation` | Own agreed NPR terms, including historical assignments |
| GET `/trips/:id` | Assigned trip summary |
| GET `/trips/:id/itinerary` | Assigned itinerary |
| GET `/trips/:id/manifest` | Accepted assignments on confirmed or in-progress trips |

Guide manifests show traveler names, dietary and accessibility requirements
as recorded on the booking, and emergency contacts. Guide responses exclude
booking prices, direct traveler contacts, birth dates, administrative notes
and other staff compensation. Completed assignments retain trip and itinerary
access. Cancelled assignments retain the summary and own compensation in the
assignment list. Neither exposes traveler manifests. Date-based lists use the
Nepal calendar. Super Admin and public users have no operational trip access.

### Trips integration test

Set `TRIPS_TEST_DATABASE_URL` to an empty disposable MariaDB schema whose name
ends in `_test`, then run from `apps/api`.

```bash
DATABASE_URL="$TRIPS_TEST_DATABASE_URL" SHADOW_DATABASE_URL= npm exec -- prisma migrate deploy --config prisma7.config.ts
npm run test:trips
```

## Financial management

Migration `20261209000006_finance` adds customer payments, expenses, staff
payments, operational advances, and individual cash-return records. Use the
existing Prisma migrate deploy command. Swagger is available at `/api/docs`
in development.

### Admin routes

Use `/api/v1/admin/finance`, an Admin session, and a trusted origin for writes.

| Method and path | Body or query |
| --- | --- |
| POST `/bookings/:id/receipts` | Receipt body below. Use it for deposits, installments, and final payments |
| POST `/bookings/:id/refunds` | Receipt body plus `originalPaymentId` |
| GET `/bookings/:id/payments` | `offset`, `limit` |
| GET `/bookings/:id/summary` | Agreed, received, refunded, net, outstanding, and derived payment status |
| POST `/bookings/:id/payments/:paymentId/void` | `{"reason":"Duplicate receipt entry"}` |
| POST `/expenses` | Expense body below. Omit `tripId` and `staffAssignmentId` for a general company expense |
| GET `/expenses`, `/expenses/:id` | List filters include `tripId`, `staffAssignmentId`, `scope=trip\|general`, `status`, `category`, `from`, and `to` |
| POST `/expenses/:id/approve` | No body |
| POST `/expenses/:id/reject`, `/expenses/:id/void` | `{"reason":"Receipt needs correction"}` |
| POST `/assignments/:id/payments` | Compensation or reimbursement body below |
| GET `/assignments/:id/payments`, `/assignments/:id/compensation` | Payment history and compensation balance |
| POST `/assignments/:id/payments/:paymentId/void` | `{"reason":"Payment recorded twice"}` |
| POST `/trips/:id/advances` | `{"idempotencyKey":"<UUID>","staffAssignmentId":"<UUID>","amount":"5000.00"}` |
| GET `/trips/:id/advances`, `/advances/:id` | Advance history, cash returns, and outstanding balances |
| POST `/advances/:id/returns` | `{"idempotencyKey":"<UUID>","amount":"500.00"}` |
| POST `/advances/:id/returns/:returnId/void`, `/advances/:id/void` | `{"reason":"Incorrect cash entry"}` |
| POST `/advances/:id/settle` | No body |
| GET `/trips/:id/summary` | Agreed revenue, cash, outstanding balances, wages, expenses, advances, and estimated gross profit |
| GET `/summaries/outstanding-customers`, `/summaries/staff-obligations`, `/summaries/unsettled-advances` | `offset`, `limit` |
| GET `/summaries/general-expenses` | Optional `from`, `to`, and `category` |

Receipt example

```json
{
  "idempotencyKey": "<UUID>",
  "amount": "300.00",
  "currency": "USD",
  "exchangeRateToNpr": "133.12500000",
  "paymentMethod": "BANK_TRANSFER",
  "transactionReference": "BANK-123",
  "transactionDate": "2026-12-09"
}
```

Staff-funded trip expense example

```json
{
  "idempotencyKey": "<UUID>",
  "tripId": "<trip UUID>",
  "staffAssignmentId": "<assignment UUID>",
  "category": "FOOD",
  "description": "Trail lunch",
  "amount": "1200.00",
  "currency": "NPR",
  "expenseDate": "2026-12-09",
  "receiptReference": "Receipt 27",
  "fundingSource": "STAFF_PERSONAL"
}
```

Use `fundingSource: "TRIP_ADVANCE"` with a `tripAdvanceId` for spending
from issued cash. Admins can use `COMPANY` for direct company spending. Use
`{"idempotencyKey":"<UUID>","type":"SETTLEMENT","amount":"3000.00","paymentMethod":"BANK_TRANSFER","paymentDate":"2026-12-09"}`
for a compensation payment. Use `ADVANCE` for a wage advance. For reimbursement
use `REIMBURSEMENT` and `expenseId` in place of `amount`. The approved expense
determines the reimbursement amount.

### Guide routes

Use `/api/v1/guide/finance` and an active linked guide profile. Guides can
submit staff-funded and advance-funded expenses for their own accepted or
completed assignments on operational trips. Expense dates must fall within
the assignment and trip date ranges.

| Method and path | Body or query |
| --- | --- |
| POST `/expenses` | Expense body above |
| GET `/expenses`, `/expenses/:id` | Own submissions. List filters include `tripId`, `staffAssignmentId`, and `status` |
| PATCH `/expenses/:id` | Pending submissions only, e.g. `{"amount":"1100.00"}` |
| POST `/expenses/:id/withdraw` | No body. Retains the submission with an audited void |
| GET `/assignments/:id/payments`, `/assignments/:id/compensation` | Own assignment only |
| GET `/advances`, `/advances/:id` | Own advances and cash-return history |

### Calculation and audit rules

- Send money and rates as decimal strings. Receipts, refunds, and expenses
  support four amount decimals. Explicit historical foreign exchange rates
  support eight decimals. NPR uses a rate of 1. Each converted transaction
  rounds to two NPR decimals, half up. Transaction dates are Nepal calendar
  dates and cannot be in the future.
- Use a fresh UUID for each new receipt, refund, expense, staff payment,
  advance, or cash return. Retry the same request with the original key.
  Changing the request, actor, or parent with an existing key returns 409
  for authorized requests.
- Customer payments use the booking currency. Net received is receipts minus
  refunds. Each refund links to an original receipt and is bounded by both
  its unused amount and the booking's refundable balance. Cancellation
  leaves refunds to an explicit decision. Outstanding customer reports
  exclude cancelled bookings. Voids keep the original row, actor, reason,
  and timestamp, and must preserve valid balances.
- Staff obligations use the agreed assignment rate × payable days + allowance.
  Cancelled assignments retain wage history and carry no further payable
  wages. Reimbursements use the approved staff-funded expense and stay
  separate from wages. Only approved expenses count as operating cost.
- Operational advances remain separate from wages and expenses. Outstanding
  cash is issued cash minus approved advance-funded expenses and recorded
  returns. A settled advance must have zero balance and no pending expenses.
  Settled advances are closed to cash and expense corrections.
- Trip gross profit estimates agreed revenue less agreed wages, wages already
  paid on cancelled assignments, and approved trip expenses. Foreign
  agreements use the recorded rates on the portions of receipts still applied
  to fully paid agreements. For unpaid foreign agreements the consolidated
  estimate is unavailable and currency-separated totals remain visible.
  Customer cash and refunds are reported separately from the gross-profit
  estimate. General expenses are reported separately from trip costs.
- Booking-row locks serialize customer balances. Trip-row locks serialize
  expense review, staff compensation, and advance reconciliation. Finance
  records preserve the applicable booking amount and currency, agreed
  assignment terms, and trip expense dates against subsequent edits.

### Finance integration test

Set `FINANCE_TEST_DATABASE_URL` to an empty disposable MariaDB schema whose name
ends in `_test`, then run from `apps/api`.

```bash
DATABASE_URL="$FINANCE_TEST_DATABASE_URL" SHADOW_DATABASE_URL= npm exec -- prisma migrate deploy --config prisma7.config.ts
npm run test:finance
```

## Trip operations and permits

Migration `20261209000007_operations` adds preparation tasks, permits,
append-only guide updates, and incidents. Apply it with the existing Prisma
migrate deploy command. Development Swagger is at `/api/docs`.

### Admin routes

Use `/api/v1/admin/operations`, an Admin session, and a trusted origin for writes.
In the table, `/trips/:tripId` identifies the scheduled departure.

| Method and path | Body or query |
| --- | --- |
| GET `/trips/:tripId/readiness` | Departure blockers, effective checklist statuses, traveler counts, and finance advisories |
| POST `/trips/:tripId/checklist/initialize` | No body. Inserts missing default tasks and retains existing edits |
| GET or POST `/trips/:tripId/tasks` | POST example below |
| PATCH `/trips/:tripId/tasks/:id` | E.g. `{"assignedStaffAssignmentId":"<assignment UUID>","isRequired":true}` |
| POST `/trips/:tripId/tasks/:id/complete` or `/reopen` | No body |
| POST `/trips/:tripId/tasks/:id/not-applicable` | `{"reason":"Participants have arranged their own lodging"}` |
| GET or POST `/trips/:tripId/permits` | POST a requirement, e.g. `{"name":"Route checkpoint clearance","travelerId":"<traveler UUID>"}`. Omit `travelerId` for group permits |
| PATCH `/trips/:tripId/permits/:id` | Record issue details and status as shown below |
| GET `/trips/:tripId/updates` | `offset`, `limit` |
| POST `/trips/:tripId/incidents` | Incident body below. The Admin may omit `staffAssignmentId` |
| GET `/incidents`, `/incidents/:id` | List filters include `tripId`, `category`, `severity`, `status`, `offset`, and `limit` |
| POST `/incidents/:id/resolve` | `{"reason":"Party returned to the trailhead safely"}`. Stores resolution notes, timestamp, and resolving Admin |

Preparation task

```json
{
  "title": "Confirm trailhead transfer",
  "category": "TRANSPORTATION",
  "isRequired": true,
  "assignedStaffAssignmentId": "<assignment UUID>",
  "dueDate": "2026-12-09"
}
```

Permit issuance

```json
{
  "status": "ISSUED",
  "permitNumber": "PERMIT-42",
  "issuingAuthority": "Issuing authority",
  "issuedAt": "2026-12-09",
  "validFrom": "2026-12-10",
  "validUntil": "2026-12-15",
  "documentReference": "internal-reference"
}
```

### Departure readiness

Checklist initialization is optional and idempotent. Default traveler, staff,
permit, and emergency contact checks follow their source records. Admins can
exempt a checklist item with a reason. Exempting a derived task leaves the
underlying booking, traveler, roster, and permit requirements in force.
Outstanding customer balances and open operational advances appear as finance
advisories. They do not block departure.

The existing `POST /api/v1/admin/trips/:id/start` route uses the same checks as
the readiness view. It requires a confirmed trip, compatible confirmed
bookings within capacity, a valid itinerary, the existing staff and traveler
requirements, completed required tasks, and issued permits covering all trip
dates. Readiness errors include the blocking task, booking, roster, traveler,
or permit issues. The trip, booking, and staff locks keep the checks and
transition atomic. Preparation tasks are editable before departure.

Permit names are configured per departure. Move requirements through
`REQUIRED`, `PROCESSING`, and `ISSUED` as appropriate. Expired or cancelled
requirements block departure until resolved or explicitly made
`NOT_REQUIRED`. A permit for a cancelled traveler reservation no longer
applies to the departure. Traveler permits must be unlinked before removing
the traveler or detaching the booking. An in-progress trip can receive permit
status and validity corrections while its traveler links stay fixed. Record
permit costs through finance using the `PERMIT` expense category.
`documentReference` is metadata for an existing document.

### Guide routes

Use `/api/v1/guide/operations` and an active linked guide profile.

| Method and path | Body or query |
| --- | --- |
| GET `/trips/:tripId/overview` | Assigned trip, itinerary, operational traveler data, emergency contacts, tasks, permits, reports, and own financial summaries |
| GET `/trips/:tripId/tasks` | Own and relevant unassigned preparation tasks |
| POST `/trips/:tripId/tasks/:id/complete` | No body. Requires an accepted assignment explicitly assigned the task |
| GET `/trips/:tripId/permits` | Permit status and coverage. Traveler and issued permit identifiers are available during confirmed and in-progress trips |
| GET or POST `/trips/:tripId/updates` | GET returns own updates. POST body below requires an accepted assignment on an in-progress trip |
| POST `/trips/:tripId/incidents` | Incident body below. Requires an accepted assignment on a confirmed or in-progress trip |
| GET `/incidents`, `/incidents/:id` | Own reports. List supports `tripId`, `offset`, and `limit` |

Guide update

```json
{
  "staffAssignmentId": "<assignment UUID>",
  "dayNumber": 2,
  "location": "Trail lodge",
  "title": "Road transfer delayed",
  "message": "The party is waiting at the agreed meeting point.",
  "status": "DELAYED"
}
```

Send a new update with `correctsUpdateId` to amend your own earlier report.
The original remains readable. A `COMPLETED` report describes operational
progress and leaves the official trip status to the existing trip workflow.

Incident report

```json
{
  "staffAssignmentId": "<assignment UUID>",
  "category": "WEATHER",
  "severity": "HIGH",
  "title": "Trail closed after heavy rain",
  "description": "The group paused at the lodge while checking access.",
  "occurredAt": "2026-12-09T10:00:00+05:45"
}
```

The guide overview exposes operational traveler information only during
confirmed and in-progress trips. Shared high and critical incident alerts
contain severity, category, status, and time. Full reports remain scoped to the
reporter and Admins. The overview excludes permit document references,
financial information about customers or other staff, and administrative
resolution notes. Completed assignments retain access to their own reports,
itinerary, and financial summaries. Incident reporting records operational
events and supports direct emergency communication.

### Operations integration test

Set `OPERATIONS_TEST_DATABASE_URL` to an empty disposable MariaDB schema whose
name ends in `_test`, then run from `apps/api`.

```bash
DATABASE_URL="$OPERATIONS_TEST_DATABASE_URL" SHADOW_DATABASE_URL= npm exec -- prisma migrate deploy --config prisma7.config.ts
npm run test:operations
```

## CMS and media

The CMS manages reusable media, plain-text articles, testimonials, FAQs, and
public contact information. The existing catalog retains its URL fields.
Use the `url` returned by a media upload in `coverImageUrl` or `imageUrl`.
Managed references are retained by foreign keys. Existing external URLs are
supported.

| Access | Path under `/api/v1` | Operations |
| --- | --- | --- |
| Admin | `/admin/media` | GET paginated/searchable metadata, POST multipart `file` |
| Admin | `/admin/media/:id` | GET, PATCH `{"altText":"Ridge at dawn","caption":"Annapurna foothills"}`, DELETE if unused |
| Public | `/media/:id/file` | GET a public image |
| Admin | `/admin/content/blog`, `/blog/:id`, `/blog/:id/status` | GET, create, edit, and set `{"status":"PUBLISHED"}`, `DRAFT`, or `ARCHIVED` as appropriate |
| Admin | `/admin/content/testimonials`, `/testimonials/:id`, `/testimonials/reorder` | List, create, edit publication and feature flags, reorder with `{"ids":["<UUID>"]}` |
| Admin | `/admin/content/faqs`, `/faqs/:id`, `/faqs/reorder` | List, create, edit active state, and reorder. Include `packageId` when reordering package FAQs |
| Admin | `/admin/content/business-profile` | GET or PUT the public profile |
| Public | `/content/blog`, `/content/blog/featured`, `/content/blog/:slug` | GET published articles |
| Public | `/content/testimonials`, `/content/faqs`, `/content/packages/:slug/faqs`, `/content/business-profile` | GET public content |

An article body is `{"title":"Trail notes","slug":"trail-notes","excerpt":"Ridge route","content":"Walk through the foothills."}`.
Render article content as text with line breaks. A testimonial can use
`{"customerName":"Reviewer","rating":5,"review":"Clear communication.","isPublished":true}`.
A FAQ can use `{"question":"Where do we meet?","answer":"At the trailhead.","isActive":true}`.
Put a profile with `{"name":"Himalayan Crest","email":"contact@example.test","phones":["+9779800000001"],"socialLinks":[]}`.

Set `MEDIA_DIRECTORY` to an absolute location outside application code.
The development default is `~/.local/share/himalayan-crest/media`. Production
requires an explicit persistent directory. Serve images through their API
URLs. Filesystem access should be restricted to the backend user. Use this
library for public assets only. Sharp checks image signatures, encoded size
and dimensions, and re-encodes JPEG, PNG, and WebP in the same format with
metadata stripped. Limit settings are listed in `.env.example`.

For tests, set `CONTENT_TEST_DATABASE_URL` to an empty disposable MariaDB
schema ending in `_test`, apply migrations, and run `npm run test:content`
from `apps/api`.

## Dashboards, reports, and audit

| Access | GET path under `/api/v1` | Output |
| --- | --- | --- |
| Admin | `/admin/dashboard` | Sales, operational queues, workforce, finance, and a short profitability preview |
| Admin | `/admin/reports/sales` | Inquiry conversion, bookings by status, sources, package popularity, and daily trends |
| Admin | `/admin/reports/financial` | Customer cash, approved expenses, wage payments, reimbursements, operational cash, and outstanding balances |
| Admin | `/admin/reports/trips/:id/profitability` | Agreed revenue, expected gross profit, margin, and outstanding obligations |
| Admin | `/admin/reports/workforce` | Guide assignment history, utilization, unavailability, license expirations, and agreed compensation |
| Admin | `/admin/reports/operations` | Departure page with readiness findings, plus active trips, completions, pending permits and unresolved incidents |
| Admin | `/admin/exports/:type` | CSV for `bookings`, `payments`, `expenses`, `staff-payments`, `trip-profitability`, or `staff-assignments` |
| Admin | `/audit/business` | Paginated actor, operation, resource ID, and timestamp |
| Super Admin | `/audit/technical` | Paginated account and authentication events |
| Guide | `/guide/dashboard` | Own profile, current trip and itinerary, upcoming assignments, assigned tasks, updates, expenses, advances, wages and upcoming unavailability |
| Public | `/health/live`, `/health/ready` | Minimal status. Readiness checks MariaDB and writable media storage |

Periods use inclusive `from` and `to` Nepal dates, up to 366 days. Sales and
finance default to the last 30 days including today. The operations departure
view defaults to today and the next 29 days. Sales activity counts records
created in the period and groups them by their current status. Inquiry
conversion is converted inquiries divided by inquiries created in that period.
Follow-ups are open records due within seven days. Finance uses transaction,
expense, or payment dates, and Nepal-local days for timestamped cash movements.
Outstanding amounts and pending queues are current balances. Workforce
utilization is distinct assigned calendar dates divided by the number of days
in the selected period. Availability means active, licensed, unassigned, and
outside recorded unavailability on the current Nepal date.

Trip profitability is the existing finance estimate divided by agreed revenue
for gross margin, when the revenue basis is available and positive. CSV limits
are 1,000 rows and 25 trips for profitability, with smaller optional `limit`.
An oversized export returns a conflict with instructions to narrow the period.
CSV excludes private contacts and administrative notes. Spreadsheet formulas
are escaped and financial decimals are retained.

Business audit records are appended in the corresponding write transaction.
Authentication and business events share the same table and separate read
permissions. The API exposes no audit edit or delete routes. The runtime
database user requires only the schema privileges needed by application
queries and should have append/read-only access to the audit table where the
hosting provider supports table-scoped grants.

### API contract and deployment

Build and regenerate the frontend contract from the repository root.

```bash
npm ci
npm exec -w apps/api -- prisma generate --config prisma7.config.ts
npm run build -w apps/api
npm run openapi:export -w apps/api
```

The machine-readable contract is `apps/api/openapi.json`. Development serves
Swagger at `/api/docs` and its JSON at `/api/docs-json`. Production disables
both. Use cookie credentials with the configured API and admin origins.
Admin onboarding comprises a temporary or supplied password. Password changes
and TOTP are optional. Super Admin bootstrap and recovery use password-only
authentication. Cookie
clients should handle 401 and 403 separately from form validation errors.
Decimals travel as strings. Calendar dates are `YYYY-MM-DD`, and timestamps
use ISO 8601 offsets. Private API responses use `Cache-Control: no-store`.

Use Node 22.12 or later in the Node 22 line and MariaDB 10.11. Install the
workspace dependencies from the lockfile and provide production environment
variables using the existing examples. Production requires HTTPS external
origins, a strong secret, a private MariaDB connection, and an absolute
persistent media directory outside the application. The default backend port
is 4000. Set `HOST=127.0.0.1` when using a reverse proxy on the same host and
set `PORT` if a process manager assigns it. Only set `TRUSTED_PROXY_IPS` to
literal addresses of infrastructure that controls forwarded headers. Limit
request body size and traffic at the edge. Forward the external host and
scheme consistently and retain the Better Auth base path.

Run `npm run start:prod -w apps/api` from the workspace root. The local
MariaDB Compose file is still for development. The optional backend image
uses `docker build -f apps/api/Dockerfile .` with workspace-root context.
Mount a persistent volume at `/var/lib/himalayan-crest/media`. Run migrations
as a separate release step with the Prisma CLI and an appropriate migration
user. Before a release, take a paired backup, inspect
`prisma migrate status`, then use `prisma migrate deploy --config prisma7.config.ts`
from `apps/api`. Verify readiness before allowing traffic.

For cPanel, confirm a Node 22-compatible persistent application runner,
environment injection, a trusted HTTPS proxy, a private MariaDB connection,
an appropriate migration user, and a writable media directory that survives
release replacement. Confirm startup file and listener support with the host.
The backend is prepared locally. Actual hosting compatibility depends on
those capabilities. [cPanel Node.js deployment guide](https://docs.cpanel.net/knowledge-base/web-services/how-to-install-a-node.js-application/)

### Backup and restoration

Pause application writes while capturing the SQL dump and media at the same
point. Use a private directory outside the application and media roots.
Keep the MariaDB option file and deployment environment file protected with
mode `0600`. Supply their paths through environment variables. The database
option file supplies the host, user, and password under `[client]`.

```bash
umask 077
mkdir -p "$BACKUP_DIR"
mariadb-dump --defaults-extra-file="$DB_CLIENT_CNF" \
  --single-transaction --quick --skip-lock-tables "$DB_NAME" > "$BACKUP_DIR/database.sql"
tar -C "$MEDIA_DIRECTORY" -czf "$BACKUP_DIR/media.tgz" .
install -m 0600 "$DEPLOYMENT_ENV_FILE" "$BACKUP_DIR/backend.env"
(cd "$BACKUP_DIR" && sha256sum database.sql media.tgz backend.env > SHA256SUMS)
```

Encrypt the protected backup at rest. Test restoration into a newly created
disposable schema and a separate empty storage directory. Use an option file
for that isolated MariaDB server with rights to the disposable schema.

```bash
(cd "$BACKUP_DIR" && sha256sum -c SHA256SUMS)
mariadb --defaults-extra-file="$RESTORE_DB_CLIENT_CNF" "$EMPTY_RESTORE_DB" < "$BACKUP_DIR/database.sql"
mkdir -m 0700 "$EMPTY_RESTORE_MEDIA"
tar -C "$EMPTY_RESTORE_MEDIA" -xzf "$BACKUP_DIR/media.tgz"
```

Point a test process at the restored schema and media directory, with test
origins and a test port. Check readiness, migration status, record counts,
and a public image. For production recovery keep paired SQL, files, and the
corresponding Better Auth secret in protected storage. Keep existing
production data intact while validating the restored instance. [MariaDB logical backup documentation](https://mariadb.com/docs/server/clients-and-utilities/backup-restore-and-import-clients/mariadb-dump)

### Finalization tests

Set `REPORTS_TEST_DATABASE_URL` to a migrated empty disposable MariaDB schema
ending in `_test`. Run `npm run test:reports` from `apps/api`.

### Verification boundaries

The backend dependency audit reports zero production advisories. The full
workspace audit still reports moderate entries through the Nest CLI and Jest
dependency chains, including glob and minimatch. Remediate those when the
compatible development tooling is updated. The Prisma-scoped Effect override
pins the patched release while retaining Prisma 7. [Effect security advisory](https://github.com/advisories/GHSA-7589-6fvf-x4pw)

Readiness reports evaluate the requested page of departures using the same
decision logic as trip start. Detailed readiness reports and profitability
CSV deliberately limit their work per response. The OpenAPI contract covers
routes, validators, authentication, and upload formats. Some older responses
still rely on the README and integration examples for field-level detail.

If the database becomes unavailable during a media upload or the filesystem
fails after a deletion, an unreferenced file can remain on disk. Compare
filenames with the media table during maintenance and back up the paired
database and files before deleting an orphan. Restore media with ownership
and permissions appropriate to the backend service user.
