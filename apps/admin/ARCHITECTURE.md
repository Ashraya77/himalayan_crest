# Admin audit and API architecture

## Phase 0 repository audit

The npm workspaces share a lockfile and run through Turbo. The Next.js admin has one App Router page. Its layout owns the session query provider, and `Access` mounts a separate authenticated provider and workspace for an eligible business admin. `Workspace` renders the overview and the four directories for inquiries, bookings, departures, and staff. Record details open in dialogs. Travelers and payment totals live in booking details, and staff availability lives in team details. At baseline, inquiry creation and editing used native forms. Lists already fetch one server page at a time, and contact searches stay in component state. The URL records the module, filter, and unsearched offset. At baseline, navigation used history replacement. The remaining effects handle UI state, focus, debouncing, and draft protection.

The NestJS API owns role and origin checks, Zod DTOs, Prisma 7 and MariaDB access, Better Auth endpoints, reporting, and Swagger. The public web workspace has separate Next.js routes and API consumers. Its form libraries and server-side inquiry handler do not participate in the admin runtime. Compose and Prisma tooling support local API development. The baseline admin used four runtime dependencies, including TanStack Query, with development-only Query DevTools.

The original admin was already using reusable TanStack Query keys, options, and mutations. Its handwritten service duplicated wire paths, query parameters, and some request types. The dashboard issues six bounded reads on a cold load, including both follow-up queues so their counts are available. The operations report performs counts and departure readiness work, so the dashboard requests a single departure in that report. Directory look-ahead prefetches at most one page per interaction. Linked bookings, travelers, and availability are record-scoped collections whose current API endpoints do not expose pagination. The entire workspace was part of the root route's initial JavaScript, making module splitting a candidate for a later performance pass. The audit did not identify a demonstrated need for virtualization or another client state library.

## Phase 1 contract generation

Run from the repository root with Node 22.22.2 or later in the Node 22 line.

```bash
npm ci
npm exec -w apps/api -- prisma generate --config prisma7.config.ts
npm run api:generate -w apps/admin
npm run api:check -w apps/admin
```

The first two commands prepare a clean checkout. The generation commands build the current API sources and initialize NestJS solely to read its OpenAPI document. They use disposable local configuration without opening an HTTP listener or connecting to MariaDB. The workflow selects the 24 operations the admin uses, including the sales report and inquiry conversion, and excludes Better Auth. Commit `src/operations/generated/admin.ts` as generator output. Run `api:check` in CI to compare it with the current NestJS document. The generated header also records a fingerprint of the selected operations so changes that leave TypeScript signatures intact can be reviewed. The normal admin build consumes the committed output.

The checked-in API snapshot predates the inquiry queue, departure period and search, inquiry status and version fields, and booking confirmation version body. Current NestJS decorators describe these inputs. Successful JSON responses on the selected operations still lack schemas in the current document. The generator marks those payloads as `unknown`, leaving HTTP 204 operations as `void`. The existing admin response projections are applied explicitly in `query/services.ts`. These projections are compile-time types based on the current API responses. Swagger cannot detect response-only changes until its response schemas are supplied. Backend refinements, permissions, and business rules remain enforced by NestJS.

The admin uses the generated request functions with its shared query options and mutation policies. Orval also emits hooks for each selected operation. The application options preserve its existing key hierarchy, pagination placeholders, invalidation, manual refresh, cancellation, and authorization scope. `adminFetch` applies the current API base, cookie credentials, caller headers, no-store policy, request timeout, and normalized errors to both generated business calls and the existing Better Auth calls. Only the minimal session user projection enters the outer cache. Workspace disposal clears the business cache, aborts pending reads, and prevents late writes from repopulating it. Authorization failures and writes never retry automatically. Business queries have no polling or focus-triggered reads. The existing visible-session check remains every five minutes, plus focus and reconnect.

Booking lists and details are fresh for 30 seconds. Other operational lists default to one minute, staff and customer reference data to five minutes, and the package picker to ten minutes. Inactive queries expire after five minutes, or 15 minutes for package pages. Mutations invalidate affected keys and preserve the existing traveler rename rollback.

## Phases 2–6 workspace changes

| Phase | Implementation and files | Operational scope |
| --- | --- | --- |
| 2 · Forms | `InquiryForm.tsx`, `Related.tsx`, `forms/`, `model.ts`, and `api.ts` | React Hook Form and Zod manage business forms, retain record revisions and drafts, and map server field errors to accessible controls. Better Auth credential forms continue to submit directly. |
| 3 · Directories | `Directory.tsx`, `directoryRows.ts`, `navigation.ts`, `Workspace.tsx`, layout, and styles | TanStack Table renders the four existing directories from server pages of 15, 30, or 50 rows. nuqs stores module, filter, page size, calendar mode, and unsearched offset. Searches stay in memory and update after 350 ms. Table order follows the API. |
| 4 · Scheduling and reports | `SalesChart.tsx`, `DepartureCalendar.tsx`, the overview, query services, and the generated client | The sales chart loads the existing 30-day aggregate report on demand. The departure calendar reads 50 trips per page with the inclusive dates supported by the API and opens existing record details. |
| 5 · Workspace tools | `CommandPalette.tsx`, `notifications.ts`, `Workspace.tsx`, and styles | cmdk provides authenticated routes, Ctrl/Cmd+K, the mobile trigger, and up to five record results per debounced search. Sonner handles mutation confirmations and relevant failures. Field and conflict messages remain local to the active form. |
| 6 · Reliability | `tests/`, the Vitest and Playwright configs, `forms/ConvertInquiry.tsx`, and the generated API client | Node tests, Vitest with Testing Library and MSW, and Playwright cover query behavior, forms, permission gates, navigation, and operational workflows. Conversion invokes the existing inquiry-to-booking endpoint and invalidates the relevant lists and sales summary. |

The customer contact and payment views remain attached to booking records, the package list is used in the inquiry form, and guides appear in Team. The existing directory endpoints use fixed sorting and the record-scoped traveler, linked booking, and availability endpoints do not paginate. The calendar remains read-only and scoped to departures. Guide assignments and staff availability are not combined into a cross-staff calendar. No bulk actions, persisted query caches, Zustand, or virtualization were needed for the current workspace.

## Phases 7–8 deployment and final audit

The production build writes `apps/admin/out/` for Apache. The exported root contains the session-check shell. Record details are dialogs and filtered module URLs resolve to that same root. The admin has no Next.js process or request-time SSR in production. It reads `NEXT_PUBLIC_API_URL` at build time and calls the existing HTTPS API with credentials. The [deployment guide](deployment/README.md) covers the workspace build, production API dependencies, cPanel configuration, cookie and CORS settings, release verification, and rollback. [Next.js static exports](https://nextjs.org/docs/app/guides/static-exports)

The login shell loads the isolated session layer. The authenticated workspace, directories, editors, calendar, charts, and command palette load in separate chunks. The date refresh runs at Nepal midnight, and business queries use targeted invalidation and bounded cache lifetimes. The audit removed the unused Tailwind loader, starter SVGs, unused illustration component, and the superseded custom toast styling. Generation and test dependencies are development-only. Only the admin workspace and shared lockfile changed.

| Check | Phase 0 baseline | Final |
| --- | --- | --- |
| TypeScript and ESLint | Passed after rerunning standalone TypeScript once Next.js generated types | Passed |
| Admin tests | Two Node test files passed | Two Node test files and four Testing Library/MSW cases passed |
| Playwright | No browser suite | Nine browser scenarios against the production export with intercepted API calls |
| Production build | Next.js build with both routes prerendered | Static export with both routes prerendered |
| Generated contract | Handwritten business client | Orval generation and drift check passed |
| Initial JavaScript | 655,797 bytes raw, 202,600 bytes gzipped | 635,045 bytes raw, 198,896 bytes gzipped |
| Apache | Source and configuration review | Local Apache served filtered root HTML, returned HTTP 404 for an unknown URL, and applied separate HTML and asset cache headers |

The bundle check counts unique JavaScript files referenced by the production root HTML and gzips each independently. The full export contains 504,986 gzipped JavaScript bytes across 26 chunks, including deferred workspace features. The scan found no test fixture values, MSW markers, or generation-only configuration in the exported scripts or HTML.

Live cPanel hosting, production HTTPS cookie behavior, and MariaDB-backed browser workflows still require an isolated deployment smoke test. Playwright exercises the frontend in Chromium with isolated browser fixtures. The local Apache check verifies static routing and cache behavior. Swagger response-schema omissions still prevent generated response typing and automatic detection of response-only drift.
