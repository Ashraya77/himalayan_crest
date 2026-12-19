# Himalayan Crest admin

Run the NestJS API and its MariaDB database first. From the repository root, run `npm run dev --workspace @himalayan-crest/admin` and visit http://localhost:3001. Use Node 22 and an existing business admin account. Guide and super admin accounts have separate permissions.

## API connection

On localhost the browser uses http://localhost:4000/api/v1 by default. For another deployment set `NEXT_PUBLIC_API_URL` to the API origin at build time. A trailing `/api/v1` is also accepted. Outside localhost an unset value uses the site's own `/api/v1` path. Configure the API's trusted origins to include the exact admin origin. Keep both hosts on the same site so browser cookies can accompany requests. Use localhost consistently during development.

The browser checks the Better Auth session before requesting admin records. Authorization remains with the NestJS controllers. Sign-in supports existing authenticator and backup-code challenges. Password change appears when the session user carries `mustChangePassword`. The client stores no credentials in local storage.

## Workspace

- Overview shows open inquiries, pending bookings, active trips, upcoming departures, up to four follow-ups per queue (overdue or next seven days) and five recent inquiries. Times use Asia/Kathmandu.
- Inquiries supports search, open, overdue and scheduled queues, status filters, creation, preferred dates and atomic detail and status changes. Open inquiries can be converted into pending bookings using the existing reservation workflow.
- Bookings, departures and staff provide searchable paged views. Review pending bookings before confirming. Inquiry updates and booking confirmations check the last update timestamp to catch stale edits. Open a departure to see linked bookings and occupancy.

Deploy the matching API before the admin client. The list filters use the inquiry `queue` and trip `period` query parameters. No schema migration is required.

## Server state

TanStack Query v5 runs in the browser. The layout provider stores the minimal Better Auth user projection. The authenticated provider is keyed by user ID and disposes of its in-memory records on logout, access loss or account changes. The session is checked on focus, reconnect and every five minutes while visible. Passwords and two-factor codes go directly to Better Auth. No session token, credentials or query data are persisted by the client.

The files under `src/operations/query` separate API contracts, key factories, reusable query options, hooks, mutations and shared client defaults. Directory keys include the API's fixed ordering, filters, search and page. The URL keeps the view, filter, page size, calendar mode and unsearched page offset. Contact searches stay out of the browser address bar. Typing waits 350 ms and submitting searches immediately. Focusing or hovering Next prefetches one page.

| Data | Fresh for | Inactive cache lifetime |
| --- | --- | --- |
| Inquiry details, booking lists and details, payment summaries | 30 seconds | 5 minutes |
| Dashboard, operational lists, trip details, travelers and availability | 1 minute | 5 minutes |
| Staff directory and customer details | 5 minutes | 5 minutes |
| Trek package picker | 10 minutes | 15 minutes |

Business queries do not poll or automatically refresh on focus. Refresh updates active workspace queries. A transient read failure can retry once. Writes and authorization failures never retry. Development builds load Query DevTools inside the authenticated workspace.

Booking details load customer contacts, payment totals and travelers on demand. Staff can add, rename and remove travelers from eligible bookings. Only traveler name edits are optimistic, with rollback on failure. Team details let administrators add or remove unavailable dates. The API enforces availability conflicts and booking restrictions.

## API generation and deployment assessment

See the [admin architecture audit](ARCHITECTURE.md) for API generation, known contract gaps, and verification. Use the [cPanel deployment guide](deployment/README.md) to build and publish the static export.

## Checks

From this directory run `npm run check-types`, `npm run lint`, `npm test`, and `npm run build`. With Playwright Chromium installed, run `npm run test:e2e` against local development or `ADMIN_TEST_EXPORT=1 npm run test:e2e` after a build.

For a live smoke test, use an isolated test database. Sign in, create a test inquiry with a follow-up, edit its notes and change its status. Reload to verify persistence. Confirm sign-out and check that an unauthorized role receives no business data.
