# Himalayan Crest homepage: cinematic direction

## Narrative sequence

The visitor arrives in the mountains, chooses a direction, studies possible routes, encounters evidence of journeys, locates the landscape, then decides whether to plan a trip. Trek search and booking links remain available without waiting for animation.

| Chapter | Emotional purpose | Current strength | Next section refinement |
| --- | --- | --- | --- |
| Hero | Arrival and scale | Mountain layers, trekker and snow edge establish place immediately. | Keep the composition; tune motion only after measuring its LCP and mobile behavior. |
| Trek Finder | Agency at the trailhead | Filters use catalogue-compatible URL parameters. | Reduce the long pale interval before Featured Treks and connect the topographic language to the next chapter. |
| Featured Treks | Possibility and ambition | Editorial image hierarchy and direct trek links. | Source distinct route photographs and let one image carry the transition into the archive. |
| Expedition Archive | Human memory and proof | Dark photographic contrast and navigable journal treatment. | Publish only verified company stories and media. The current reference-photo preview cannot serve as proof of completed expeditions. |
| Explore Nepal | Spatial orientation | Country outline, catalogue-backed markers and destination links. | Replace repeated reference imagery with approved regional photos and strengthen the map-to-landscape handoff. |
| Closing content | Decision and inquiry | Booking navigation exists. | Replace the generic bullet-list conclusion in a later phase with a concise, human-led invitation. |

## Shared visual rules

- Use snow, glacier and mountain-ink surfaces as one continuous sequence. The hero keeps its existing snow edge; gentle SVG ridges now connect Featured Treks to the archive and the archive to Explore Nepal.
- Use the shared section-width, spacing, eyebrow, heading and body tokens in `globals.css` as new chapters are refined. Typography may change character by chapter, but should keep consistent scale and alignment.
- Photography carries narrative meaning. Do not repeat the same reference photo in several chapters once approved route and company material is available. Do not label reference imagery as a Himalayan Crest expedition.
- Reveal images with a short mask, then let them remain still. Use parallax only for layered scenes with a depth cue, at desktop widths, and never for search controls or body copy.
- Keep native scrolling. GSAP and ScrollTrigger are already installed; Lenis is not. Add a smooth-scroll layer only if measured interaction quality warrants it.
- Entrance motion must be optional, interruptible, and skipped for reduced motion or offscreen content. Navigation and controls work before motion finishes.

## Audit findings to resolve chapter by chapter

- The Finder and Featured Treks repeat the eyebrow-heading-description pattern with a long pale pause between them. Their former section paddings also used different scales. Treat the Finder as a brief decision point before returning to landscape photography.
- Featured Treks uses an editorial grid, but the archive and Explore Nepal both return to a large image beside copy. A later archive pass should make verified field photography feel full bleed; Explore Nepal should emphasize spatial discovery rather than another image-and-caption layout.
- Ama Dablam appears in three chapters. A distinct photographic sequence is the biggest remaining content requirement; approved route photos can differentiate the catalogue, while company-owned expedition media must carry the archive.
- The archive's current preview cannot establish company credibility. Keep the honest disclosure until verified expedition stories, dates and photographs exist.
- Entrances were implemented independently with similar fades and masks. Shared utilities now set one motion vocabulary; future passes should give each reveal a reason tied to the chapter instead of adding more motion.
- The existing closing bullet list and booking box are visibly generic after the map. A later phase should make the final invitation a calm resolution to the expedition narrative while retaining direct booking access.

## Current audit and performance limits

- The original Trek Finder-to-Featured Treks pale interval and hard white/ink/glacier cuts made the page read as separate designs. The shared ridge seams and tighter section spacing address the two strongest cuts; each chapter still needs its own image and copy pass.
- The repeated Ama Dablam image appears in Featured Treks, the archive preview, and Explore Nepal. This is a content limitation, not a reason to imply unverified company work.
- Browser inspection at 390px and 1440px found no horizontal overflow and one H1. Images have reserved aspect ratios. Before the hero was separated from the asynchronous catalogue content, the development-server layout-shift observer recorded a transient footer shift on one mobile load. The same observer recorded zero layout shift at both widths after the change. Production CLS still needs measurement when the existing build/type errors are resolved.
- The hero trekker was reported as an LCP image by Next.js, so it now loads eagerly. Recheck LCP and image competition in a production build.
- Full lint and type/build gates remain blocked by unrelated existing UI component errors and missing dependencies. Keep those failures visible rather than treating development screenshots as a production performance result.
