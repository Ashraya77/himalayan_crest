# Himalayan Crest web

The public Next.js website uses sample trek, destination, and journal content. It runs independently of the API and database. The contact and reservation forms validate in the browser and report their local validation results.

## Design and publication settings

The Glacier & Slate tokens and fluid type scale live in `src/app/globals.css`. Reuse the semantic Tailwind colors (`primary`, `secondary`, `muted`, `surface`, `foreground`, `border`, `ring`, `destructive`, `success`) and the shared components in `src/components/shared/`. Manrope is the default font; use `font-editorial` selectively for Cormorant Garamond accents. `ResponsiveImage` reserves its aspect ratio and supplies responsive `sizes`; pass a meaningful `alt` or an empty string for decorative images.

Contrast checks (WCAG 2.2): primary/white 7.31:1, foreground/background 12.35:1, muted text/background 6.28:1, muted text/muted surface 5.35:1, secondary text/secondary 5.59:1, secondary text/hover 4.63:1, destructive/white 6.52:1, success/white 6.08:1, border/background 3.06:1. These meet AA text and non-text contrast thresholds for their intended use.

Set `SITE_ENV=production` and `SITE_URL=https://<canonical-domain>` only on the public production deployment. Until both are set, metadata requests `noindex`, `robots.txt` disallows crawling, the sitemap is empty, and JSON-LD is omitted. The booking preview always requests `noindex`. The URL must be an HTTPS origin with no path. Manrope and Cormorant Garamond are self-hosted through `next/font/local` from Latin WOFF2 files in `src/assets/fonts/`; their OFL notices are stored beside them. Do not publish the sample records as real trips; replace the content boundary in `src/lib/api/content.ts` with validated API data before launch.

## Start from the monorepo root

Use Node 22 and npm 10.9.9. Install dependencies and start only the public website.

```bash
npm ci
npm run dev -- --filter=@himalayan-crest/web
```

Open http://localhost:3000. The mock site works without an environment file. When integrating the REST API, copy `apps/web/.env.example` to `apps/web/.env.local` and set `API_BASE_URL`. Read it on the server through `src/lib/api/client.ts`.

## Find the right folder

| Folder                         | What belongs there                                              |
| ------------------------------ | --------------------------------------------------------------- |
| `src/app/(marketing)/`         | Public routes, shared layout, loading state, and error boundary |
| `src/components/ui/`           | shadcn/ui primitives                                            |
| `src/components/layout/`       | Navbar, mobile navigation, and footer                           |
| `src/components/shared/`       | Cross-route components such as headers and cards                |
| `src/features/`                | Components for a specific page or interaction                   |
| `src/data/mock/`               | Sample treks, destinations, and journal articles                |
| `src/lib/api/`                 | Server-only content access and the REST fetch utility           |
| `src/types/` and `src/config/` | Domain types and site configuration                             |
| `public/images/`               | Local placeholder photography                                   |

Add a page at `src/app/(marketing)/your-route/page.tsx` and export its metadata there. Keep pages and layouts as Server Components. Add `"use client"` to the smallest component that needs event handlers, browser APIs, or interactive hooks. Pass it only the data it needs.

Edit mock records in `src/data/mock/` and read them through `src/lib/api/content.ts` in routes. The detail pages generate their static slugs from those records. When switching to REST, replace the implementations in `content.ts`, validate API responses against the expected shapes, and keep the existing return values. Use `notFound()` when a detail route has no record.

## Components and styling

### Navigation

Global navigation labels and routes live in `src/config/navigation.ts`. The Peak Climbing, Cultural Tours, Langtang Region, and Manaslu Region entries are provisional and intentionally render as non-clickable “Soon” items until their routes and offerings are confirmed. “Trekking” temporarily leads to the existing all-treks listing. No new route is implied by these labels.

There is no Himalayan Crest logo asset in `public/`, so navigation uses a temporary text-only wordmark. Replace it with the approved logo when one is supplied; no mountain icon is treated as a brand mark.

The navbar supports `solid` and `transparent` variants. The marketing layout enables transparency only on `/`, becomes solid after the top sentinel scrolls away, and stays solid on internal routes. The fixed header reserves space in solid mode and overlays the homepage hero in transparent mode. The hero includes a localized top contrast treatment behind white navigation.

Import existing primitives such as `Button` from `@/components/ui/button`. To add a primitive, run `npm exec --workspace @himalayan-crest/web -- shadcn@latest add <component>` from the root and review its source, dependencies, and theme changes. Use Tailwind utilities and semantic colors such as `bg-background` and `text-muted-foreground`. Change the palette in `src/app/globals.css`. Use kebab-case for file names, PascalCase for components, and descriptive lowercase slugs for URLs.

### Homepage hero media

Media paths and landscape crop settings are centralized in `src/config/hero-media.ts`. Scene composition and mobile placement are in `src/features/home/hero.module.css`. The current landscape is a resized photograph by Vyacheslav Argenberg ([Wikimedia Commons source](https://commons.wikimedia.org/wiki/File:Ama_Dablam_and_the_Himalayas,_Mountains_of_Nepal.jpg), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)); attribution appears with the hero.

The layered hero is waiting for approved photographic assets. Supply (1) a high-resolution transparent, full-body trekker or mountaineer cutout with matching daylight, perspective, and commercial rights, and (2) a wide transparent snow foreground with a genuine irregular ridge and enough detail for large desktops. A dedicated portrait landscape crop would improve narrow-screen art direction. Add their paths to the nullable slots in `hero-media.ts`, update image dimensions and positioning in `hero.module.css`, and retain source and license records. The current single-photo presentation uses a soft bottom fade into the snow-white surface; it does not invent a foreground person or snow silhouette. The reference screenshot was not included with the attached text brief, so layout decisions follow the written direction.

## Verify and open a pull request

```bash
npm run lint -- --filter=@himalayan-crest/web
npm run check-types -- --filter=@himalayan-crest/web
npm run build -- --filter=@himalayan-crest/web
npm run start --workspace @himalayan-crest/web
```

Start a branch from the repository’s default branch and keep changes focused on one task. Run the checks, verify the affected routes, and open a pull request with a short summary and verification results. Include screenshots when changing the interface.
