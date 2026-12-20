# Himalayan Crest — repository instructions

## 1. Project objectives and scope

Himalayan Crest is a trekking and tourism business platform. The public website is the primary frontend/design focus: an immersive, trustworthy introduction to trekking in Nepal, with useful trip discovery, accessible navigation and a clear inquiry journey for international visitors. The admin and API are separate business operations applications. A public-website task does not authorize changing them.

Inspect the current code, applicable nested instructions, and Git status before any implementation. Prefer the smallest effective change, reuse existing components/utilities, preserve behavior and design decisions, and avoid unnecessary abstractions or dependencies. Do not redesign established pages, change contracts, or modify unrelated files without owner approval. Escalate ambiguous requirements, material design changes and architectural decisions before proceeding.

## 2. Verified stack and repository map

Baseline: `main` at commit `e2581ed57eb08f6bb7c9b204ba27ed5fcd20a9f4` (inspection on 2026-12-20). Recheck manifests and implementation on each task; source takes precedence over this snapshot and older direction documents.

- npm workspaces (root `package-lock.json`), Turborepo, TypeScript, Node 22 (`.nvmrc`, engines), npm 10.9.9. The root declares `apps/*` and `packages/*`; the current tracked apps are web, admin and api, with no shared packages directory.
- `apps/web` — `@himalayan-crest/web`, Next.js 16.5.0 App Router, React 19.3.1, strict TypeScript, Tailwind CSS 4.3.3 via the Turbopack loader, CSS Modules, shadcn/ui-style New York primitives with Radix, CVA, clsx/tailwind-merge, Lucide icons. GSAP/ScrollTrigger, Motion, Embla, React Three Fiber/Drei/Three are existing dependencies; their presence does not mean every page uses them. React Hook Form and Zod are used for forms. Default port 3000. Next config enables cache components and partial prefetching; this app is **not** configured as a static export.
- `apps/admin` — `@himalayan-crest/admin`, Next.js/React at the same versions, TypeScript, plain global CSS, TanStack Query/Table, React Hook Form/Zod, Orval-generated API client, nuqs, cmdk, FullCalendar, Recharts and Sonner. Default dev port 3001. One static-export App Router shell with query-string views and dialogs, authenticated against the external API. The production artifact is `apps/admin/out/`, served over HTTPS by Apache/cPanel. Preserve static export and cookie/authorization boundaries.
- `apps/api` — `@himalayan-crest/api`, NestJS 11 with Express, Prisma 7.10.1 and MariaDB 10.11 (`mysql` datasource, MariaDB adapter), Better Auth 1.7.30, Zod DTOs, Swagger/OpenAPI. Default port 4000, prefix `/api/v1`. Business modules cover users/auth, staff, destinations/packages, customers/inquiries/bookings, trips, operations/permits, finance, media/content, audit/reports and system health. NestJS owns authorization and business rules. Preserve MariaDB, not PostgreSQL.
- `compose.yaml` — local MariaDB and isolated test-db services; not a production deployment prescription.
- `docs/` — database documentation, homepage cinematic direction, Nepal terrain credits/geometry. `apps/admin/ARCHITECTURE.md` and `apps/admin/deployment/README.md` explain admin contracts and shared hosting. `apps/api/README.md` documents backend setup, endpoints, tests and deployment.
- Root `AGENTS.md` is shared policy. Existing `apps/web/AGENTS.md` and `apps/admin/AGENTS.md` include Next.js-generated rules: preserve them and consult the installed Next.js docs under `node_modules/next/dist/docs/` (resolve from the relevant workspace) before changing Next code. Follow more-specific nested instructions within their scope. Do not remove generated blocks or upgrade Next without approval.

## 3. Public website architecture and current implementation

Work in `apps/web` for public-site features unless the agreed scope explicitly crosses workspaces.

| Path (relative to apps/web) | Responsibility |
| --- | --- |
| `src/app/(marketing)/` | Public route pages and shared Navbar/Footer/skip-link layout, loading/error states |
| `src/app/layout.tsx`, `globals.css` | Root metadata, font, semantic theme and shared cinematic tokens |
| `src/components/layout/` | Navbar, mobile navigation, wordmark, footer, context-sensitive appearance |
| `src/components/ui/` | Existing shadcn-style interactive primitives |
| `src/components/shared/` | Container, Section, SectionHeading, PageHeader, ResponsiveImage, cards and accessible links |
| `src/features/home/` | Homepage sections, motion, cinematic scenes and maps |
| `src/features/treks/` | Catalogue filters/query, catalogue, search, itinerary |
| `src/features/forms/` | Contact/reservation preview form |
| `src/lib/api/`, `src/app/api/inquiries/route.ts` | Server-only content/fetch boundary, inquiry validation and proxy |
| `src/lib/seo/`, `src/app/robots.ts`, `src/app/sitemap.ts` | Metadata, canonical URL, JSON-LD, crawl/indexing policy |
| `src/config/`, `src/types/`, `src/data/mock/` | Site/navigation/hero config, typed domain records and sample content |
| `public/`, `src/assets/` | Local photography, terrain assets, credits, fonts |

Implemented public routes: `/`, `/treks`, `/treks/[slug]`, `/destinations`, `/destinations/[slug]`, `/about`, `/blog`, `/blog/[slug]`, `/contact`, `/booking`; `/api/inquiries` is a POST route handler. Detail pages use `generateStaticParams`, `generateMetadata` and `notFound()` where appropriate. Routes and features already exist; inventory their actual imports before changing them.

Current homepage composes Hero, TrekFinder, PopularTreks, ExploreNepal (ExploreNepalMap), MeetYourGuides, HimalayanExperience and TripPlanner. Other checked-in features (e.g. ExpeditionArchive, NepalTerrainMap/terrain-scene, journey gallery/selector) are not necessarily mounted by that route. Do not silently restore or remove them. `docs/homepage-cinematic-direction.md` is design history, not authoritative route composition.

The catalogue/content boundary `src/lib/api/content.ts` reads sample trek, destination and article records. The public site runs without the database. Contact and booking use local-only PreviewForm (no contact message or reservation is sent). Homepage TripPlanner can submit an inquiry to its same-origin `/api/inquiries` route when server environment `API_BASE_URL` is configured. The handler validates, bounds the body, preserves the origin and forwards to NestJS `/api/v1/inquiries`; HTTP 201 with `received: true` means inquiry received, **not** a confirmed booking. Keep preview/disabled/error states honest. No unverified live service, price, route, guide identity, availability or testimonial should be shown as real. Navigation's null-href “Soon” entries are intentional placeholders. The site still needs approved real content and publication validation before launch.

Admin implementation: `src/app/` contains session/query layout and root shell; `src/operations/` contains Access, Workspace, overview, directories (inquiries/bookings/departures/team), detail dialogs, forms, navigation, generated API and query layers. Follow admin architecture docs for query keys, invalidation, session/cache isolation, and generated contract drift. Do not hand-edit `src/operations/generated/admin.ts`. API implementation uses modules/controllers/services, DTOs and modular Prisma schema/migrations; inspect the actual bootstrap in `src/main.ts` and its contracts. Do not generate or migrate production DBs during frontend work.

## 4. Code and component conventions

- Next App Router and Server Components by default. Keep route modules responsible for data/metadata/composition, features for page-specific behavior, shared components for true cross-route reuse, primitives for controls, and config/types/lib for reusable nonvisual logic.
- Add `'use client'` only at the narrow interactive boundary. Keep server-only API modules and credentials out of client dependency graphs; pass minimal serializable typed props. Preserve Next cache/Suspense/request-data conventions and loading/not-found/error behavior.
- Use existing `@/` alias, kebab-case filenames in public web, PascalCase React components, named exports for ordinary components and lowercase descriptive route slugs. Preserve established admin/API naming. Prefer strict types, meaningful names, pure small utilities and explicit validation of untrusted data. Avoid blanket casts, `any` and suppressed diagnostics.
- Reuse Container, Section, PageHeader, SectionHeading, cards, ResponsiveImage, Button, Input, Select, Dialog and related primitives. Inspect `cn` (`src/lib/utils.ts`), CVA variants and existing props before creating alternatives. Extract only proven shared behavior; avoid generic framework layers.
- Adapt existing CSS Modules for complex layouts/scenes; use semantic Tailwind utilities and theme variables for ordinary layouts/controls. Keep selectors scoped. Match nearby formatting; root Prettier uses two spaces, semicolons, single quotes, trailing commas and 100-column width (generated primitives can differ). Avoid unrelated formatting churn.
- Preserve typed filters, URL query parameters, selection and browser history behavior. Use React Hook Form/Zod and explicit accessible field errors where applicable; validate server-side independently, handle loading/submission/errors, prevent duplicate submits and do not misrepresent completion.
- Never expose secrets, API keys, database URLs, session tokens, personal data or local env values in client code, logs, diffs, screenshots, fixtures or commits. Use existing env examples without real values. Only explicitly public settings belong in public env variables. Respect existing request limits, timeout, cookie, CORS, authentication, origin checks and access rules. Never bypass them to make a demo work.

## 5. UI/UX and design consistency

Premium Himalayan adventure travel: editorial photography, geographic authenticity, purposeful storytelling, clear information hierarchy and reassuring trip planning. Prefer distinctive compositions to repetitive generic cards, excessive copy, badges, ornamental effects or stock-template patterns. Prioritize useful search, route details, comparison, wayfinding and a direct inquiry path rather than making visitors wait for animations.

- Default web theme is Glacier & Slate in `globals.css`: semantic background, surface, foreground, primary, secondary, muted, border, ring, destructive/success colors. Base primary is #365b6d; homepage scope `body:has(#home-hero)` overrides the primary to #07579f and uses snow/glacier/ink surfaces. Reuse `--cinema-*`, `site-container`, `home-title`, `home-description`, `home-header`, `home-link`, `home-action` where applicable.
- The active root layout self-hosts Manrope via `next/font/local`. Cormorant Garamond assets exist but are not loaded by the current root layout; do not assume an active serif family from older README language. Follow actual type scale and weights; coordinate any typography/palette changes with the owner.
- Preserve the homepage hero composition, native scrolling, adaptive transparent-to-solid homepage navbar and solid internal navigation. Retain meaningful actions, visibility, section rhythm and keyboard usability. Use existing page/component variants, not a new visual system or admin styling.
- Use authentic, licensed/owner-approved photographs with accurate captions and attribution; preserve credits including `public/experience-credits.txt`, `public/terrain-credits.txt` and source records. Do not imply illustrative photography depicts company staff or trips. Keep terrain geometry/projection/markers synchronized when editing map-specific code. No new map service or key without agreement.
- Motion has a specific purpose and must remain optional. Reuse `src/features/home/cinematic-motion.ts`, existing scoped GSAP/ScrollTrigger patterns, CSS motion or already-used libraries. Do not add competing animation or smooth-scroll libraries (Lenis is not installed). Keep links, controls and content usable without motion, avoid scroll hijacking, and clean up observers, media queries, timelines and listeners.

## 6. Responsive design

Build mobile-first, not a desktop layout squeezed onto phones. Reuse existing breakpoint and container rules (site-container at 374/640/1024px) and feature-specific layouts; use fluid sizes, min/max widths and sensible wrapping. Preserve crop/art direction, meaningful text, readable type, navigation and actionable targets across widths. Avoid fixed screen heights that clip content, hidden overflow used to conceal bugs, and hover-only interactions.

Check at 320, 390, 768, 1024 and 1440 CSS px as relevant, also mobile landscape and zoom/reflow. Verify menus/dialogs, scroll sections, touch controls, forms, loading and long real-world strings. Horizontal scrollers may be intentional locally; the document must not overflow unintentionally. Interactive terrain/scenes need usable non-WebGL and reduced-motion fallbacks.

## 7. Accessibility

Target WCAG 2.2 AA. Respect existing semantic landmarks, skip link and focus styles; one descriptive page H1, ordered H2/H3 headings, native links/buttons and real labels. Icon-only actions need accessible names; decorative media use empty alt or are hidden from assistive tech, informative images use concise contextual alt. Never duplicate labels via ARIA. Verify keyboard order, Escape/dismiss and appropriate focus restoration/trapping, visible focus (including on media), accessible status/error announcements, text contrast (4.5:1 normal, 3:1 large text and relevant non-text UI) and reduced motion. Aim for at least 44px touch targets for primary actions; meet WCAG AA minimum target-size requirements. Preserve meaning without color, hover, sound or animations. Test screen-reader semantics and keyboard flow as practical.

## 8. Performance

Protect Core Web Vitals (targets, not claimed measurements: LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 at p75). Use Next Image/ResponsiveImage with reserved dimensions/aspect ratio and actual responsive `sizes`, prioritize only the measured above-fold LCP asset, lazy-load offscreen media, avoid layout shifts and excessive image payloads. Preserve local font loading; avoid extra heavy font variants. Defer 3D and heavy motion below the fold; only animate visible content, limit WebGL/device work, avoid hydration for static content, respect device and motion preferences. Keep meaningful server HTML, native scrolling and fallback paths. Reuse existing libraries; profile bundle and production behavior before proposing additional dependencies. Distinguish dev observations from production measurements.

## 9. SEO and accurate content

Use `createPageMetadata`, `createRootMetadata` and `src/lib/seo/site-url.ts` for unique titles/descriptions, canonical URLs and Open Graph/Twitter metadata. Use `structured-data.tsx` for appropriate validated Organization/Breadcrumb/Article/TouristTrip JSON-LD only when substantiated; no fake Review/Offer/rating schema. Use semantic HTML, meaningful internal links, descriptive alt, natural readable search intent and stable slugs. Coordinate any URL changes and redirects; do not introduce dead routes or index duplicate filter permutations.

Preserve fail-closed indexing: `isPublicProduction()` requires production Node/SITE_ENV, valid HTTPS origin SITE_URL and production Vercel environment if set. Otherwise robots disallow crawling, robots metadata is noindex, sitemap is empty and JSON-LD stays off. Booking preview always noindex. Sitemap presently includes only six static public paths; review published detail routes after verified real content becomes available. Never enable indexing of sample/preview data or change deployment publication settings without owner approval. Verify rendered metadata, canonical/robots/sitemap and JSON-LD against real approved content, not only source.

## 10. Development, tests and quality gates

Use Node 22 and npm 10.9.9 (admin deployment docs specify Node >=22.22.2 within that line). From repository root:

- Install only when needed with `npm ci` (one lockfile). Web dev: `npm run dev -- --filter=@himalayan-crest/web`; web production preview after build: `npm run start -w @himalayan-crest/web`.
- Public-web checks: `npm run lint -w @himalayan-crest/web`, `npm run check-types -w @himalayan-crest/web` (Next typegen + tsc), `npm run build -w @himalayan-crest/web`. No web test script or committed automated web suite was found in the inspected tree. Use focused browser verification; do not claim tests that do not exist. Add testing infrastructure only if assigned/approved.
- Root scripts: `npm run dev`, `npm run lint`, `npm run check-types`, `npm run build`, `npm test` run Turbo tasks where defined; targeted workspace checks usually suffice. `npm run format` formats the whole repo; prefer formatting only changed files.
- Admin when in scope: `npm run lint -w apps/admin`, `npm run check-types -w apps/admin`, `npm test -w apps/admin` (Node unit + Vitest integration), `npm run build -w apps/admin`, `npm run test:e2e -w apps/admin` (Playwright; consult README for browser/export prerequisites). For contract changes, generate Prisma first and run `npm run api:check -w apps/admin`; use the documented generator, not manual edits. Follow deployment docs for static preview and bundle measurement.
- API when in scope: `npm run db:up` for local development; `npm exec -w apps/api -- prisma generate --config prisma7.config.ts`; `npm run lint -w apps/api`, `npm run check-types -w apps/api`, `npm run build -w apps/api`, `npm run test:unit -w apps/api`. Use documented `test:integration`/domain test scripts and disposable test DB (never production or a real customer). See API README and `.env.test.example` for setup.
- Establish a baseline before implementation when feasible. Historical homepage direction docs mention earlier build/type/lint blockers; remeasure, do not assume still present or fixed. For UI changes inspect actual affected routes in browser at responsive widths, verify keyboard/reduced motion, interactive controls, navigation, form states, console/network and screenshots as relevant. Use synthetic fixtures or authorized isolated environments; no live submissions without approval.
- Before completion report precise commands and outcomes, scope/files, manual checks and reproducible failures or blockers. Do not conceal failing checks or mark a task complete on another agent's assertion. A config-only edit needs config syntax/schema and diff checks, not unrelated builds or dependency installs.

## 11. Git and collaboration

Use focused branches/PRs from the intended current base; inspect status/diff, preserve existing user changes and never reset, revert or overwrite another agent's work. Do not commit secrets, generated build artifacts, unnecessary lockfile changes or unrelated changes. Only change dependencies with justification and owner approval. No destructive DB or Git actions, force-pushes, direct merges/deployments or production writes without explicit authorization.

Custom Codex agents live in `.codex/agents/`. The root/main agent orchestrates and selects only relevant specialists; a small task can be handled without the entire team. Use parallel read-only investigations and independent implementation only when beneficial. Avoid duplicate work and concurrent writers to the same files. Agent instructions are behavioral boundaries, not extra permissions.

1. **architect** investigates current source and requirements; proposes task graph, file ownership, component/data/API contracts, dependencies, risks, acceptance criteria and test plan. Ask owner for approval on unresolved requirements or major changes.
2. **ui-ux** drafts design specs for visual work: layout, reuse, responsive states, motion, accessibility and interactions; frontend implements only the agreed direction.
3. **frontend** implements bounded tasks after dependencies/design are settled, reusing existing architecture. When parallel changes could overlap, the orchestrator assigns disjoint paths or uses separate Git branches/worktrees from a common base, then integrates sequentially. Agree shared contracts before writes. Stop and surface conflicts instead of guessing or overwriting.
4. **seo-content** reviews search/content accuracy and may edit explicitly assigned SEO/content paths after coordination; it does not independently redesign or change logic. If it needs a frontend-owned file, hand back a precise recommendation or wait for exclusive ownership.
5. **qa** reviews the integrated implementation independently, reproduces issues, and reports results against acceptance criteria. Read-only by default; fixes require explicit assignment and exclusive file ownership. Re-run relevant checks after fixes.
6. Owner reviews the integrated diff and decides whether to approve/merge/release; parent agent reports evidence and remaining risks.

Handoffs: give the receiving agent the requirement and approved spec, base ref, exact allowed paths/read-only scope, interface/prop/data/URL contracts, dependencies, acceptance criteria, verification commands and expected deliverable. Each agent returns summary, evidence (paths/symbols), files changed, checks/results, blockers and unresolved decisions. Parent waits for dependencies, consolidates, verifies integration and requests owner review. Do not recursively spawn teams or invoke all five for routine changes unless coordination is useful and authorized.

Example invocation in current Codex: “Use architect to plan the trek detail UX. Ask ui-ux to specify responsive states and seo-content to audit current metadata in parallel, without edits; wait for both. After I approve, assign frontend exclusive ownership of the agreed files, then have qa independently test the integrated result. Do not merge.”
