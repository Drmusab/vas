# Compare Versions V5

Open **Pre-Production → Story Intelligence → Compare Versions**. The documentary example starts with beat B-04 selected. The candidate moves the finding from fourth to third and changes “suggest a possible relationship” to “proves the intervention caused the observed outcome.” An editor can accept that move, reject the rewrite, and inspect the qualified passage in its new position before preparing a Script handoff.

## A. Repository audit

The existing shell already owned the canonical route, sidebar, breadcrumbs and historical URL redirects. Compare Versions was the last Story Intelligence destination rendered by the shared placeholder. It now has a concrete page. The dynamic child route handles unknown view names. The six canonical pages continue to use the existing navigation configuration.

The implementation reuses the shared workspace panel, Lucide icon wrapper, illustrative Key Moments stills, time formatter, local Story Diagnostics finding and repair fixtures, generated Research skill inventory, and isolated Chrome test harness. The other Story Intelligence workspaces own their respective records. Their domain-specific review models did not provide an immutable, multi-parent narrative snapshot and selective comparison session.

The supplied V5 brief and screenshot, implemented sibling workspaces, navigation report, and Skills Map informed the implementation. A separate Compare Versions V4 specification and the five architecture files named in the brief were unavailable in this checkout.

## B. Frontend architecture

The route mounts one Svelte 5 workspace. It holds frozen snapshots, the active review, archived sessions and session-local successor markers. Selection is a canonical change ID. The canvas, rail, ledger, inspector, meaning warnings, reference impact and adoption plan read the same selection and review state. Switching projects preserves each project's review while the workspace stays mounted.

Each session identifies two fixed input snapshots. A new pair starts a new decision history and archives the previous one. Snapshots include project, owner module, revision, parent snapshot IDs, schema, author, date and editorial state. Review decisions, correspondence confirmations, conflict choices and blind preferences have undo and redo history. Creating a receipt captures the decisions and proposed content at that instant.

The page uses native form controls, disclosure panels, buttons and modal dialogs. At compact widths the inspector opens as a keyboard-accessible drawer. The version list can collapse independently of the two revision selectors. Ledgers and sequence rows scroll inside their panels.

## C. Comparison algorithms

| Operation                | What the frontend calculates                                                                                                                                                                                                                                                                           |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Entity alignment         | Match stable IDs, then connected sets of declared predecessor/successor IDs, then declared keys and authored counterpart proposals. One-to-many and many-to-one lineage retain every participating ID. Ambiguous groups expose the candidate correspondences for human review.                         |
| Structural changes       | Compare relative ranks among aligned one-to-one peers. An inserted unit alone does not create a move for every subsequent beat. Show source and destination positions and separate planned-time changes from order decisions.                                                                          |
| Text differences         | Compute a longest common subsequence of Unicode word, sentence or paragraph tokens. Retain original punctuation, whitespace and mixed-direction text. Beyond 400,000 matrix cells, show the whole excerpt replacement.                                                                                 |
| Meaning review           | Detect English cues for certainty, causality, negation, quantity, scope, attribution, time and conditions. Display the before/after passage, the rule or supplied annotation, its uncertainty and an editorial action. Human confirmations and verification requests remain traceable to that warning. |
| References and decisions | Compare reference slots, targets, versions, availability and recorded review dispositions. Flag retained Research references around revised wording. Existing missing or stale links remain visible even when comparing an exact snapshot copy produces zero edits.                                    |
| Three-way comparison     | Validate a named common ancestor by traversing both parent chains. Compare branch fields against that base. Compatible edits coexist in a field-level proposal. Divergent edits, delete/edit, incompatible order, split/merge, reference and dependency conflicts retain the competing values.         |
| Selective adoption       | Reconstruct a working sequence from the baseline and the accepted material fields. Check resulting dependencies, payoff, reference freshness, rejected reciprocal moves, overlapping conflicts and outstanding high-risk interpretations. Unrelated concerns accompany the preview as warnings.        |

## D. Interactive features

- Select, swap or inspect revisions. Filter the Version Stack, create an in-memory snapshot, or mark a snapshot as a successor. A superseded comparison blocks new handoffs.
- Navigate aligned changes in split, unified, structural and text-focused views. Inspect unchanged beats, source versus planned time, explicit evidence links, and promise/payoff targets.
- Search and filter the ledger by layer, change type, risk and decision. Sort by order, layer or risk. Select a row or rail item to update the canvas and inspector together.
- Accept, reject, defer, request verification or propose revised wording. Inspect reviewer rationale, earlier decisions, linked Diagnostics records, affected references and potential downstream effects.
- Hide version identities for a blind review, record a preliminary preference, then reveal the corresponding revision. The preference is independent of adoption.
- Inspect a three-way comparison. Select either branch's field, retain the base, enter a local draft, or defer the conflict. Preview the proposed field values and their origins.
- Prepare a destination-specific receipt and export the review as JSON. It includes revision snapshots, change IDs, alignment, decisions, provenance, branch choices and prior sessions. The handoff status reads **Handoff Preview — Not Sent**.

## E. Mock boundaries

Both projects are authored examples. Each provides five frozen revisions, including an alternative branch and a two-parent preview. An archived example demonstrates a previously accepted move, a rejected rewrite, a deferred change and its original receipt. The technical project includes Arabic and English text.

The stills illustrate the documentary fixture. The technical project uses transcript-only previews. Source references and Diagnostics links describe local fixture records. Nine skill descriptors use identifiers from the historical registry. Five comparison advisors display authored review guidance. Entity comparison, diffing, filtering, dependency validation and receipt generation execute locally.

## F. Testing results

Validation used the repository's Node/Svelte checks and its isolated Chrome harness against the production build.

| Check                                                          | Result                                                                                                                                                                                                                                       |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`                                                | Svelte and TypeScript passed with zero errors and zero warnings.                                                                                                                                                                             |
| `npm run lint` and `npm run format:check`                      | ESLint and Prettier passed.                                                                                                                                                                                                                  |
| `npm test`                                                     | 242 tests passed, including 26 Compare Versions domain regressions.                                                                                                                                                                          |
| `npm run build`                                                | The static adapter produced the production build, including the canonical Compare Versions page.                                                                                                                                             |
| `npm run test:compare:browser` with `VAS_BROWSER_MODE=preview` | Exercised the rendered components and full editorial workflows at 1440×900 and 960×640. The runner also checks uncaught browser errors and off-origin/API requests. [Recorded checks](../verification/compare-versions-browser-results.json) |
| `npm run test:story:browser` with `VAS_BROWSER_MODE=preview`   | 53 navigation checks passed, including canonical URLs, refresh, legacy redirects and neighboring destinations. [Recorded checks](../verification/story-navigation-browser-results.json)                                                      |

The production build exposed an obsolete prerender target after the last placeholder gained a concrete route. The build now prerenders the six concrete views. An identical-copy regression also caught pre-existing broken links appearing as new edits. The comparison engine now distinguishes snapshot health from changes between revisions.

[Desktop capture](../verification/screenshots/compare-versions-v5/valley-1440.png) · [Compact capture](../verification/screenshots/compare-versions-v5/technical-960.png)

## G. Changed files

| Location                                                                | Files                                                                                                                                                                                                         |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New route                                                               | `src/routes/pre-production/story/compare-versions/+page.svelte`                                                                                                                                               |
| Updated fallback                                                        | `src/routes/pre-production/story/[view]/+page.ts`                                                                                                                                                             |
| New comparison domain and styles in `src/lib/compare-versions/`         | `models.ts`, `fixtures.ts`, `compare.ts`, `merge.ts`, `review.ts`, `workspace.svelte.ts`, `workspace.css`                                                                                                     |
| New components in `src/lib/components/pre-production/compare-versions/` | `Workspace.svelte`, `VersionStack.svelte`, `Canvas.svelte`, `Inspector.svelte`, `ReviewPanels.svelte`, `Dialog.svelte`                                                                                        |
| Test changes in `verification/`                                         | New `compare-versions-state.test.ts` and `compare-versions-browser-smoke.mjs`. Updated `story-navigation-browser-smoke.mjs` and the verification README.                                                      |
| Browser evidence in `verification/`                                     | `compare-versions-browser-results.json`, `story-navigation-browser-results.json`, new captures in `screenshots/compare-versions-v5/` and refreshed navigation captures in `screenshots/story-navigation-v4/`. |
| Scripts and documentation                                               | `package.json`, `README.md`, `docs/compare-versions-v5.md`                                                                                                                                                    |

## H. Known limitations

Reviews live in browser memory for the life of the mounted workspace. Export JSON to retain a copy before leaving or reloading. The lexical rules cover a narrow English vocabulary. Arabic passages support display and textual diffing. Semantic interpretation, source verification and ambiguous identity still require editorial judgment.

Merge proposals describe field-level choices. A selective handoff contains candidate changes approved for that pair. A competing branch or manual conflict resolution remains inspectable in the merge proposal. Its overlapping candidate change must be omitted from the candidate handoff. Real media playback, live evidence retrieval, AI execution, durable revision storage and application to Script or Studio require integrations outside this frontend.
