# Workspace Information Architecture Refactor V7

VAS Workspace navigation has been consolidated around canonical module ownership and production lifecycle boundaries. This is a strictly frontend-only refactor; no backend services, Tauri commands, database schemas or canonical entity identities were added or modified.

## Architectural changes

1. **Workspace-level Series Studio**: Relocated `Series Studio` out of `Pre-Production` to `Workspace → Series Studio` directly after `Home`, with canonical routes at `/series-studio/{builder,bible,episodes,arc-timeline}` (and `/series-studio` redirecting 307 to `/series-studio/builder`). All four existing Series Studio views, AI Series Council, reviewed proposals, lock protection, continuity checks, Research references and local Script handoff previews are reused directly.
2. **Expandable Media group**: Replaced separate top-level `Media Intelligence` and `Library` entries with one expandable `Media` Sidebar container (`id: 'media'`) housing `Library` (`/library`) and `Media Intelligence` (`id: 'media-intelligence'`, retaining `Semantic Search` and `Smart Collections`). Visual grouping does not merge domain ownership or routes: `Library` remains the canonical asset owner (`owners.asset === 'Library'`), independent of `Media Intelligence`.
3. **Preserved Pre-Production architecture**: Kept `Ideas Lab` (5 views), `Research Lab` (7 views), `Transcript`, `Story Intelligence` (exclusively under `Pre-Production` with its 6 canonical views and 9 legacy redirects), `Script`, `Storyboard`, `Shot List` and `Production Plan` (`Blueprint`, `Runway`, `Readiness`; standalone `Resources` remains removed with its legacy redirect to `Runway`).

## Single navigation registry & breadcrumbs

[navigation.ts](../src/lib/data/navigation.ts) and [series-navigation.ts](../src/lib/data/series-navigation.ts) act as the single source of truth for Sidebar rendering, active-route and collapsed-parent highlighting, breadcrumb generation (`breadcrumbsForLocation`) and Command Palette destinations (`commandPaletteLinks`).

- Series Studio breadcrumbs: `Workspace → Series Studio → <View>` (no `Pre-Production` segment).
- Media breadcrumbs: `Workspace → Media → Library` and `Workspace → Media → Media Intelligence → <View>` (visual grouping without forcing a `/media/` URL prefix).
- Pre-Production breadcrumbs: `Workspace → Pre-Production → Story Intelligence → <View>` and `Workspace → Pre-Production → Production Plan → <View>`.

## Workspace context & Episode-to-Project navigation

- [series-spaces.svelte.ts](../src/lib/integration/series-spaces.svelte.ts) retains workspace-isolated `SeriesStore` instances (`vas-workspace` and `medical-media`) inside `ProductionSession`, with separate browser storage keys and isolated Research reference adapters.
- [context.ts](../src/lib/series/context.ts) defines `ProjectSeriesContext` with optional Series membership (`seriesId`, `seasonId`, `episodeId` nullable for standalone projects such as `valley`, `tutorial` and `blank`).
- Selecting an episode with a linked project in the active Workspace (such as `vsa-s1-e02` in `vas-workspace`) exposes a contextual **Open Script** link carrying validated `workspace`, `project`, `series`, `season` and `episode` parameters and a **Return to Series Studio** link in Script. Episodes without a linked Script project omit the link rather than silently switching to an unrelated project, and invalid or cross-workspace query parameters are rejected without mutating active Script state.

## Route compatibility

| Destination        | Canonical path                                                          | Compatible legacy path                       |
| ------------------ | ----------------------------------------------------------------------- | -------------------------------------------- |
| Series Studio root | `/series-studio` → `/series-studio/builder`                             | `/pre-production/series-studio`              |
| Series Builder     | `/series-studio/builder`                                                | `/pre-production/series-studio/builder`      |
| Series Bible       | `/series-studio/bible`                                                  | `/pre-production/series-studio/bible`        |
| Episode Planner    | `/series-studio/episodes`                                               | `/pre-production/series-studio/episodes`     |
| Arc Timeline       | `/series-studio/arc-timeline`                                           | `/pre-production/series-studio/arc-timeline` |
| Library            | `/library` _(unchanged)_                                                | —                                            |
| Media Intelligence | `/media-intelligence/{semantic-search,smart-collections}` _(unchanged)_ | —                                            |

Legacy Series Studio URLs render [LegacySeriesRedirect.svelte](../src/lib/components/shell/LegacySeriesRedirect.svelte), which redirects once after hydration via `goto(target, { replaceState: true })`, preserving repeated query parameters, encoded text and hash anchors without redirect traps on browser Back navigation.

## Verification record · 2026-11-23

- `npm run check`: 0 Svelte/TypeScript errors and 0 warnings.
- `npm run lint`: 0 errors and 0 warnings (`--max-warnings 0`).
- `npm run format:check`: passed across all configured frontend, docs and verification files.
- `npm test`: **367 / 367** tests passed (including 7 new V7 tests in [workspace-navigation-v7.test.ts](../verification/workspace-navigation-v7.test.ts)).
- `npm run build`: static production build passed (`@sveltejs/adapter-static` wrote `build/`).
- `npm run test:routes`: **57 / 57** HTTP route shells passed (HTTP 200 across all canonical and legacy paths).
- Production browser regression (`VAS_BROWSER_MODE=preview`): **661 / 661** checks passed across all **17** automated browser suites with **0** failures and **0** uncaught runtime errors, including 20 checks in [workspace-navigation-v7-browser-results.json](../verification/workspace-navigation-v7-browser-results.json) and captures in [screenshots/workspace-navigation-v7](../verification/screenshots/workspace-navigation-v7/).

## Known boundaries

- Retained the established V4 Pre-Production sequence (`Transcript` before `Story Intelligence`, followed by `Script`) to preserve chronological pipeline alignment and existing V4 regression expectations.
- Legacy client-side query/hash-preserving redirects require JavaScript after hydration; a static fallback link is rendered in the prerendered HTML.
- `Library` and `Media Intelligence` remain navigation shells (`WorkspacePlaceholder.svelte`) with frontend-only fixtures; no media-processing pipelines or backend services were added.

## Global scope update (`NEWS-REMOVAL-01` · 2026-12-31)

- Permanently removed the global `News` route (`/home?view=news`) and navigation item. Global scope navigation now centers on **Workspaces** and **Calendar**: `Home`, `Workspaces` (active workspaces, `Archive`, `New workspace`), `Calendar`, `AI System`, and `Settings`.
- Visiting `/home?view=news` resolves cleanly to `Destination unavailable`.
- Preserved `/pre-production/research/news-desk` solely as a legacy Research Lab Discovery alias (`resolveCanonicalPathname('/pre-production/research/news-desk') === '/pre-production/research/discovery'`).
