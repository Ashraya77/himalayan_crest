# Himalayan Crest web

The public Next.js website uses sample trek, destination, and journal content. It runs independently of the API and database. The contact and reservation forms validate in the browser and report their local validation results.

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

Import existing primitives such as `Button` from `@/components/ui/button`. To add a primitive, run `npm exec --workspace @himalayan-crest/web -- shadcn@latest add <component>` from the root and review its source, dependencies, and theme changes. Use Tailwind utilities and semantic colors such as `bg-background` and `text-muted-foreground`. Change the palette in `src/app/globals.css`. Use kebab-case for file names, PascalCase for components, and descriptive lowercase slugs for URLs.

The hero placeholder is a resized photo by Vyacheslav Argenberg. Keep its attribution with the image until it is replaced. [Wikimedia Commons source](https://commons.wikimedia.org/wiki/File:Ama_Dablam_and_the_Himalayas,_Mountains_of_Nepal.jpg) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

## Verify and open a pull request

```bash
npm run lint -- --filter=@himalayan-crest/web
npm run check-types -- --filter=@himalayan-crest/web
npm run build -- --filter=@himalayan-crest/web
npm run start --workspace @himalayan-crest/web
```

Start a branch from the repository’s default branch and keep changes focused on one task. Run the checks, verify the affected routes, and open a pull request with a short summary and verification results. Include screenshots when changing the interface.
