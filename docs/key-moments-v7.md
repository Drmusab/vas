# Key Moments Intelligence V7

Open **Pre-Production → Story Intelligence → Key Moments**. The canonical address is `/pre-production/story/key-moments`.

## A. Frontend audit

The existing navigation registry already owned the canonical address, breadcrumbs, active state and legacy redirects. Its generic Story page supplied a placeholder. The explicit route now renders inside the same SvelteKit layout. The dynamic prerender list excludes this leaf, and the Narrative inspector links to the implemented workspace.

The implementation reuses the shell, Lucide wrapper, panel and control styles, Transcript media contract, Scenes source intervals and edition catalog, Research fixture records and Skills Map registry. The VSA fixture references the owner's passage, scene, observation, claim, evidence and beat identifiers. The documentary fixture supplies its own illustrative source catalog. The app has no playable documentary recording. The supplied design image provides the five reference stills.

## B. Implemented UI

List, Gallery and Atlas share a searchable library with role and status filters, warning filter, priority sorting, manual marking, fixture import and portfolio selection. Preview shows the selected moment's representative still, original source clock and excerpts at the cursor. Each Atlas lane uses actual source intervals. Editors can seek, zoom, fit and inspect overlapping candidates, speech, visual observations, roles, flags and statuses. Lists expand in batches of 40 on the larger datasets.

The Passport shows identity, source anchors, rationale, status, freshness and actions. Local, narrative and evidence context, five inspectable ratings, a portfolio chart and its text summary sit below the source workspace. Detailed tasks open in keyboard-accessible dialogs. At 960×640 the Passport opens in a drawer-style dialog and portfolio details collapse into the summary.

## C. Canonical contracts

All editorial intervals use integer milliseconds and half-open source bounds `[startMs, endMs)`. The original interval and independently revisioned cut variants have separate identities. The current source catalog and a moment's captured reference revisions are separate. Every source lookup is scoped to its asset and workspace. Annotations specify the exact referenced interval and whether its omission blocks approval or needs review.

Decisions capture reviewer, rationale, source version, reference revisions, cut, acknowledged conditions, timestamp and review revision. A handoff captures its destination, intended target, original range, preferred cut, source revisions, requirements, review state and editorial note. Diagnostic requests can describe unresolved conditions. Production-facing drafts require a current approved cut.

## D. Shared local state

One route-scoped Svelte workspace holds the project, selected ID, separate source playhead, checked IDs and filters. Mutations validate a working copy before installing the next snapshot. Undo/redo retains up to 20 local edits per project. Switching projects restores that project's decisions, selection, playhead and drafts. Leaving the route or refreshing ends the session.

Candidates can enter review or request context. An editor records approval, rejection or a context request during review. Approved and rejected moments can be reopened. Source revalidation records a separate decision. It preserves the prior approval and cannot transfer approval to a different cut.

## E. Functional workflows

- **P0.** Select KM-024 and inspect its three source passages. Its short cut omits the following qualification. The review screen exposes the blocking annotation and the outstanding claim.
- **P1.** In Cut Sandbox, compare the 24-second original and the 73-second qualified cut. Save the preferred cut, enter review, acknowledge the advisory claim and record a rationale. The history and portfolio update together.
- **P1.** Compare two candidates for an explicit editorial purpose. Inspect related moments through typed relationships. Reviewing simulated Council advice creates a local proposal or records rejection or dismissal. Ten mapped descriptors resolve to the existing inventory, including the short-form manifest alias.
- **P2.** Prepare a reviewed cut for Narrative Structure, Script, Storyboard or Studio, or prepare a Story Diagnostics review request. Inspect the stored package under Moment lineage. Simulate an upstream revision in Trust Delta to see which references changed. Revalidation retains the original handoff snapshot and flags it for renewed review.

## F. Verification

Domain regressions cover time integrity, project isolation, filters, review transitions, draft independence, historical snapshots, portfolio derivation, 500 overlapping records and undo/redo. The browser suite exercises the canonical route, keyboard selection, review queue, source seeking, context blocking, revisions, proposals, workspace switching and responsive inspection. Production-browser evidence is recorded in [the interaction results](../verification/key-moments-browser-results.json).

Executed on November 18, 2026.

| Command                          | Result                                                 |
| -------------------------------- | ------------------------------------------------------ |
| `npm run check`                  | Passed with zero errors and warnings                   |
| `npm run lint`                   | Passed with zero warnings                              |
| `npm run format:check`           | Passed                                                 |
| `npm test`                       | 165 tests passed, including 16 Key Moments regressions |
| `npm run build`                  | Passed and generated the static frontend               |
| `npm run test:moments:browser`   | 32 checks passed against the production build          |
| `npm run test:narrative:browser` | 53 checks passed against the production build          |
| `npm run test:story:browser`     | 53 checks passed against the production build          |

Browser runs used `VAS_BROWSER_MODE=preview`, isolated Chrome profiles and loopback Vite servers. All three completed with zero uncaught runtime errors. Key Moments and Narrative checks confirmed that requests stayed local and contained no API calls. Key Moments was visually inspected at 1440×900 and 960×640. The smaller layout provides a modal Passport and restores keyboard focus to its opener on dismissal. Captures are available in [the desktop view](../verification/screenshots/key-moments-v7/documentary-1440.png) and [the smaller edited workspace](../verification/screenshots/key-moments-v7/workspace-960.png).

The first sandboxed build encountered a Windows directory-creation permission error. The authorized rebuild and subsequent production verification completed successfully.

## G. Files

- `src/lib/key-moments/` contains the contracts, domain operations, fixtures, scoped state and styles.
- `src/lib/components/pre-production/key-moments/` contains MomentsWorkspace, Still, Atlas, Passport, Overview, Inspector, EditorialReview, CutSandbox, Compare, CandidateImport and Handoff.
- `src/routes/pre-production/story/key-moments/+page.svelte` renders the feature. The Story dynamic entry list and Narrative BeatInspector link were updated.
- `static/images/moment-reference.png` supplies reference crops. The surrounding UI and all controls render as components.
- `verification/key-moments-state.test.ts` and `verification/key-moments-browser-smoke.mjs` exercise the new feature. `verification/workspace-browser-harness.mjs` extracts the existing Narrative runner's browser utilities. The Narrative and Story navigation suites cover the shared harness and canonical navigation.
- `package.json` registers the new checks. The README links this report. Browser results and captures are under `verification/` and `verification/screenshots/key-moments-v7/`.

## H. Known limitations

Source changes, the Council and editorial assessments use deterministic local fixtures. The technical, interview, lecture, sports and investigation scenarios demonstrate editorial use across domains. Source seeking on the documentary changes time and transcript context while the representative still remains fixed. Playback requires a future media integration. Skills are metadata descriptors. Review decisions and handoffs are in memory. Drafts carry stable references for inspection and require a future integration to reach a downstream module.
