# Himalayan Crest admin

Run the NestJS API and its MariaDB database first. From the repository root, run `npm run dev --workspace @himalayan-crest/admin` and visit http://localhost:3001. Use Node 22 and an existing business admin account. Guide and super admin accounts have separate permissions.

## API connection

On localhost the browser uses http://localhost:4000/api/v1 by default. For another deployment set `NEXT_PUBLIC_API_URL` to the API origin at build time. A trailing `/api/v1` is also accepted. Outside localhost an unset value uses the site's own `/api/v1` path. Configure the API's trusted origins to include the exact admin origin. Keep both hosts on the same site so browser cookies can accompany requests. Use localhost consistently during development.

The browser checks the Better Auth session before requesting admin records. Authorization remains with the NestJS controllers. Sign-in supports existing authenticator and backup-code challenges. Password change appears when the session user carries `mustChangePassword`. The client stores no credentials in local storage.

## Workspace

- Overview shows open inquiries, pending bookings, active trips, upcoming departures, the first four scheduled follow-ups in the next seven days and five recent inquiries. Times use Asia/Kathmandu.
- Inquiries supports search, status filters, creation, editing and separate status changes. Conversion to a booking is outside this release.
- Bookings, departures and staff provide paged, read-only views. Open a departure to see linked bookings and occupancy.

## Checks

From this directory run `npm run check-types`, `npm run lint`, `node --experimental-strip-types --test tests/operations.test.mjs` and `npm run build`.

For a live smoke test, use an isolated test database. Sign in, create a test inquiry with a follow-up, edit its notes and change its status. Reload to verify persistence. Confirm sign-out and check that an unauthorized role receives no business data.
