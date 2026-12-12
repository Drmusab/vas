# Story Intelligence navigation consolidation V4

Subsequent feature work implemented Narrative Structure at its canonical route. See [Narrative Structure V4](narrative-structure-v4.md). The audit below records the navigation migration baseline, when Narrative still used the shared placeholder. Key Moments, Teaching Flow, Story Diagnostics and Compare Versions retain their original shells.

Story Intelligence now has one navigation parent: **Pre-Production → Story Intelligence**. The six canonical pages use `/pre-production/story/<view>`. This is a frontend routing/composition migration; feature stores, source ownership and media-processing infrastructure are unchanged.

## Audit and preserved implementations

The previous navigation contained six Story Intelligence destinations under Media Intelligence and separate Pre-Production entries for Narrative Structure, Key Moments and Scenes & Topics. Only Scenes & Topics had a dedicated functional workspace. Narrative Structure, Key Moments, Teaching Flow, Story Diagnostics and Compare Versions used the existing generic page shell; there were no separate analysis implementations or Diagnosis Queue components to migrate in this checkout.

The complete Scenes & Topics workspace is reused through its original component import, including timeline, scene/topic explorers, matrix, concepts, source inspector, opportunities, advisor, review dialogs and local state. Its ten components, domain models, fixtures, source resolvers, CSS and state store were not moved, copied or rewritten. Their physical `components/media-intelligence/scenes-topics` location remains stable because navigation ownership does not require changing source ownership.

The generic page implementation was extracted without behavior changes into `WorkspacePlaceholder.svelte`. Both the existing catch-all and the five canonical Story shell routes render that one component. Compare Versions is retained at its new canonical destination. No new feature shell, fake analysis capability, horizontal navigation bar or top-level Diagnosis Queue was introduced.

Media Intelligence retains Semantic Search and Smart Collections. All other global navigation entries, Pre-Production modules and contextual actions remain present.

## Route migration

| View                | Canonical path                              | Compatible former paths                                                                |
| ------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------- |
| Narrative Structure | `/pre-production/story/narrative-structure` | `/media-intelligence/story/narrative-structure`, `/pre-production/narrative-structure` |
| Key Moments         | `/pre-production/story/key-moments`         | `/media-intelligence/story/key-moments`, `/pre-production/key-moments`                 |
| Scenes & Topics     | `/pre-production/story/scenes-topics`       | `/media-intelligence/story/scenes-topics`, `/pre-production/scenes-topics`             |
| Teaching Flow       | `/pre-production/story/teaching-flow`       | `/media-intelligence/story/teaching-flow`                                              |
| Story Diagnostics   | `/pre-production/story/story-diagnostics`   | `/media-intelligence/story/story-diagnostics`                                          |
| Compare Versions    | `/pre-production/story/compare-versions`    | `/media-intelligence/story/compare-versions`                                           |

`src/lib/data/story-navigation.ts` is the shared route catalog for sidebar children, page search, breadcrumb labels, active-route matching and compatibility destinations. Canonical URLs never redirect. Unknown and similarly named paths are excluded. The canonical dynamic route validates its view and enumerates the five existing shells for static prerendering; Scenes & Topics has its own explicit canonical route wrapper.

All nine legacy paths use the same lightweight frontend redirect component. It calls SvelteKit `goto` with `replaceState`, preserves query strings (including repeated and encoded values) and anchors, and includes a real canonical link if automatic navigation fails. Prerendering resolves only the canonical path; deep-link state is read after hydration because SvelteKit disallows query access during static generation. There are no server API endpoints, backend redirect rules or redirect chains. Legacy paths remain compatible rather than maintaining second feature implementations. Automatic compatibility navigation requires JavaScript, like the existing interactive workspace.

## Sidebar and state behavior

- Story Intelligence sits immediately after Transcript and before Script.
- Its six children follow the requested order; the three former standalone entries are removed.
- The existing `story` preference ID and `vas-sidebar-branches-v1` storage key are preserved. Existing preference records require no migration.
- Visiting a canonical or compatible old URL opens Pre-Production and Story Intelligence and highlights one leaf. Other expanded branches retain their preferences.
- Clicking the parent toggles children without navigation. Native button Enter/Space behavior and `aria-expanded`/`aria-controls` remain intact.
- Collapsing a branch or the entire sidebar does not remount the current workspace or reset its selected scene/inspector. Navigating away and reloading retain each module's pre-existing state lifecycle; no new persistence is introduced.
- Breadcrumbs show Workspace → Pre-Production → Story Intelligence → selected page. Workspace search exposes all six canonical destinations. The Scenes “Find a scene” action is preserved.
- Browser regression found a search popup could remain closed when focus was restored by Back navigation. Typing or Ctrl/Cmd+K now reopens it, and a delayed blur cannot close the popup after focus returns to its input.

## Changed files

| Files                                                               | Change                                                                                            |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `src/lib/data/story-navigation.ts`                                  | Added shared route labels, canonical paths and finite legacy aliases                              |
| `src/lib/data/navigation.ts`                                        | Relocated the existing branch and removed standalone duplicates                                   |
| `src/lib/components/shell/Sidebar.svelte`                           | Shared canonical active-route matching and Story workspace context                                |
| `src/lib/components/shell/Topbar.svelte`                            | New ownership breadcrumbs and six canonical search results                                        |
| `src/lib/components/shell/WorkspacePlaceholder.svelte`              | Extracted the existing generic page implementation for reuse                                      |
| `src/lib/components/shell/LegacyStoryRedirect.svelte`               | Shared query/hash-preserving frontend redirect with a fallback link                               |
| `src/routes/pre-production/story/scenes-topics/+page.svelte`        | Relocated the original Scenes route wrapper; imports the same workspace                           |
| `src/routes/pre-production/story/[view]/{+page.ts,+page.svelte}`    | Canonical composition and route validation for the five existing shells                           |
| `src/routes/media-intelligence/story/scenes-topics/+page.svelte`    | Replaced the old wrapper with compatibility navigation                                            |
| `src/routes/[...section]/+page.svelte`                              | Resolves remaining aliases, otherwise renders the extracted shell                                 |
| `verification/story-navigation.test.ts`                             | Hierarchy, uniqueness, retained navigation, aliases, deep links and terminal redirect regressions |
| `verification/story-navigation-browser-smoke.mjs`                   | Actual navigation, keyboard, preferences, legacy URLs, refresh and responsive checks              |
| `verification/scenes-browser-smoke.mjs`                             | Points the existing complete feature regression suite to the canonical route                      |
| `verification/routes-smoke.mjs`                                     | Covers all six canonical and nine compatible old paths alongside existing modules                 |
| `package.json`                                                      | Includes changed routes and new checks in existing test/lint/format commands                      |
| `README.md`, `verification/README.md`, `docs/scenes-topics-v3.1.md` | Updated entry points and linked this migration report                                             |

No dependencies, backend files, databases, Python/Rust code, APIs, executable skills or media services were added or changed.

## Validation

- `npm test`: all 121 regressions passed (the prior 114 plus seven navigation tests). The navigation tests also passed again after the prerender-safe redirect adjustment.
- `npm run check`: zero errors and zero warnings.
- `npm run lint`: passed with zero warnings.
- `npm run build`: static production build passed; all six canonical Story pages were generated. An initial build exposed query access during prerendering; that was corrected by deferring deep-link capture until hydration.
- Production `test:story:browser`: 53 assertions passed, including nine old URLs, six canonical refreshes, search, Back navigation, keyboard toggles, persisted preferences, related modules, 960×640 and 390×844 layouts. No uncaught runtime errors.
- Production `test:scenes:browser`: all 52 existing functional assertions passed at the new canonical URL, including selection, matrix, boundaries, source references, reviews, handoffs, undo, 50/100-scene fixtures and responsive layouts. No uncaught runtime errors or off-origin application requests.
- HTTP regression against the fresh production preview on port 5178: all 39 route shells passed, including all canonical and compatible Story paths and neighboring modules.
- `npm run format:check`: passed across the complete configured frontend, reports and verification scope.

Navigation tests use isolated headless Chrome and temporary loopback-only preview servers; they do not control the user's browser. Results are in `verification/story-navigation-browser-results.json` and `verification/scenes-browser-results.json`. Navigation screenshots are under `verification/screenshots/story-navigation-v4/`.

This migration preserves what exists. It does not implement the five analysis modules that are currently page shells. Scenes & Topics keeps its existing frontend-only simulation and reload-reset behavior.
