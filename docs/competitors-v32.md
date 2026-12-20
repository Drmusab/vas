# Channels / Competitors V32

## What the demo answers

An editor can examine a public performance difference, look for a counterexample and propose an original test. Open **Channels → Competitors** at `/channels/competitors` in **AI Learning Demo**. All creators, observations, timestamps, permissions and reviewer decisions in this workbench are synthetic. Edits and receipts last for the current page session.

The example shows why a ratio alone cannot justify copying an opening. A failure-first explanation appears in a post at **3.10×** its baseline and in another at **0.50×**. A post at **2.40×** uses a different opening. Creative Transfer offers an independent tabletop demonstration and a definition-first control for human review.

## Walkthrough

1. In **Registry**, open FrameTheory Systems. Add it to Watch, filter by that list and then clear the filters. **Landscape** shows the qualitative assessment and its earlier revision. Check profiles in Registry if you want to restrict the next cohort.
2. With the default filters and no selection, open **Benchmarks → Create cohort → Freeze benchmark**. The demo keeps `BEN-1` and adds `BEN-2`. Changing filters narrows the view. Freeze another cohort to recompute results.
3. Inspect `OBS-01` and expand **Baseline evidence**. The public count is 31,000 at 48 hours. Five other publications have a median of 10,000 and a range of 8,400–11,600. Inspect `AGE-12` and `POLICY` for a mismatched age and a display-only source. Both show a dash and a reason. Neither gets a ratio.
4. Open **Outliers → OBS-01 → Inspect Failure-first explanation**. Compare `OBS-02` at 5,500 / 11,000 with `OBS-04`, a strong result without the mechanism. **Changes** shows earlier and later observations alongside the detection time. Actual edit time and performance attribution remain unknown.
5. Choose **Extract mechanism**. Edit the original adaptation, audience, assets, constraints or experiment. Undo and redo operate on this draft. Choose **Analyze → Experiments**. Review all seven originality checks after the last edit.
6. Enable **Include LOCAL evidence** before completing the checklist and build a packet to see a blocked proposal. Inspect the source chain. Choose **Revise proposal**, remove LOCAL, repeat the checks and build a new revision.
7. Choose **Submit for review → Approve local packet → Confirm simulated handoff → Simulate acceptance**. This records one Channels handoff preview. The receiving experiment store stays unchanged. A returned proposal needs a new revision and review.
8. In **Whitespace**, inspect **Automation / Demo** for missing coverage. **AI agents / Demo** has zero matches in a classified sample. An opportunity proposal preserves all sampled references, including local-only sources. Choose **Limit matrix to shareable observations** to recalculate for the smaller sample before proposing a review. Analyze owns opportunity assessment and Strategy owns investment priority.
9. Switch to Medical Media or the empty sandbox and back. Each workspace keeps its own selection, history and drafts. The reset button asks for confirmation and restores only the active workspace’s Competitors demo.

## Evidence and calculation rules

| Decision       | Behavior                                                                                                                                                                                                                                                                                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Identity       | Compare normalized platform and handle within one workspace. A single profile may have several relationships and channels. The total counts each tracked profile once. Owned accounts remain with Connected Channels.                                                                                                                                              |
| Scope          | The initial 30-day AI Learning sample has 8 tracked profiles and 53 subject records. 52 permit display, 49 qualify for the supply matrix, 8 qualify for the default benchmark and 5 of those are outliers. The metric strip derives its values from the current scope.                                                                                             |
| Benchmark      | Default to organic YouTube explainers about AI agents in EN · US. Match the public count definition, accumulation window, topic, format, market, promotion, age and permissions. Compare at 48 ± 2 hours with at least 3 distinct baseline posts. Channel and cohort baselines are available.                                                                      |
| Calculation    | Divide the observed count by the median of eligible comparison counts. Exclude the target, duplicates and unusable samples. The age tolerance also applies between subject and reference. Positive starts at 1.75× and negative ends at 0.70×. These thresholds and sample sizes are configurable demo choices.                                                    |
| Holds          | A limited or ineligible comparison returns `null`. A genuine zero subject count remains zero when eligible. Set topic and format to **Match per item** to inspect `THIN` with one reference and `ZERO` with a zero median. A 21-day freshness limit applies independently of the selected time window.                                                             |
| Source policy  | Check acquisition, retention, display, computation, sharing, export, assistance and expiry separately. Unknown permission cannot authorize a use. Expired payloads are hidden. A later restriction suppresses affected derived results without changing the stored cohort. CTR, watch time, retention, revenue, ad spend, conversion and overlap stay unavailable. |
| Atlas          | Reviewer-defined depth, breadth and accessibility are ordinal. Format diversity counts profile formats up to five. Rings highlight cohort membership. Tied markers are offset for legibility. Spatial proximity gives no evidence of audience overlap.                                                                                                             |
| Coverage       | One topic and format per distinct classified publication. Reference-only posts and profile snapshots are excluded. A sample below four is insufficient. Where the fixture has coverage, counts of 0, 1, 2–3 and 4+ mean zero observed, low, moderate and high supply. A question mark indicates missing coverage. Demand is unknown.                               |
| Interpretation | Ten mechanism categories are illustrated. A reviewed pattern is still a hypothesis. The advisor uses deterministic rules. The change ledger compares five publication pairs and ten channel history pairs in the default scope, including an unavailable item whose deletion is unconfirmed.                                                                       |
| Transfer       | Review requires an eligible supporting example, contradictory evidence, a current reviewed pattern, original execution checks and valid permissions for every referenced source. Material edits clear the checks. The packet records the pattern and benchmark revisions, audience, proposal, limitations, reviewer, action and history.                           |

## Implementation gates and ownership

| Gate                        | Delivered                                                                                                                                                                                                                               |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CMP-00 · Audit              | Inspected the Channels shell, workspace fixtures, shared modal, profile and public observation contracts, Analyze routes and baseline logic, handoff previews, Governance and the skills registry.                                      |
| CMP-01 · Foundation         | Reused the existing Competitors route and all seven Channels destinations. Extended the shared profile and workspace state. The ten workbench modes stay inside the same page.                                                          |
| CMP-02 · Analysis           | Added frozen cohorts, diagnostic reason codes, a qualitative SVG atlas, the source inspector and proposal validation. The benchmark uses external observations because Analyze’s matched baseline expects owned publication references. |
| CMP-03 · Creative review    | Added strong and weak examples, mechanism assessment, packaging and profile history, topic-by-format coverage, and editable proposals with undo and redo.                                                                               |
| CMP-04 · Review and handoff | Added the local advisor, source checks, originality review, revision history, duplicate prevention and explicit simulated confirmation. Native inputs, keyboard focus and responsive layouts use the existing app shell.                |

The shared Channels dataset owns current profiles, public notes and handoff previews. The feature keeps only workspace-specific analysis, history and working state. Svelte 5 components render TypeScript selectors and actions. The existing modal helper, Lucide icons, Channels tokens, canonical serialization, revision diff, UTC utilities and deep freeze helper are reused. No new packages, routes or backend code are required.

The six preview destinations are Idea Lab, Strategy, Research Lab, Analyze → Opportunities, Analyze → Experiments and Analyze → Learning. A candidate lesson or hypothesis needs evaluation by the receiving module. The demo has no authority to create a lesson, experiment, approved script or strategy.

## File tree and responsibilities

`+` marks additions. `~` marks files updated for this feature. The tree lists the V32 changes in the shared checkout.

```text
vas/
├── ~ README.md                         Entry point and demo scope
├── ~ package.json                      Verification commands and file coverage
├── docs/
│   ├── ~ BUILD_LEDGER.md               Delivery summary
│   └── + competitors-v32.md            Workflow, methodology, file guide and results
├── src/lib/
│   ├── channels/
│   │   ├── ~ domain.ts                 Optional profile tracking and Analyze destinations
│   │   ├── ~ engine.ts                 Shared handoff links for Experiments and Learning
│   │   ├── ~ workspace.svelte.ts       Per-workspace desk state and reset
│   │   └── competitors/
│   │       ├── + domain.ts             Typed observations, patterns, cohorts and packets
│   │       ├── + fixtures.ts           Synthetic profiles, histories, policies and publications
│   │       ├── + registry.ts           Identity, edits, filters, revisions and permissions
│   │       ├── + benchmark.ts          Comparability, sampling, median and frozen results
│   │       ├── + selectors.ts          Metrics, evidence, coverage, change detection and advice
│   │       ├── + transfer.ts           Drafts, originality checks, packet building and review
│   │       └── + workspace.css         Scoped layout, charts, focus and size adjustments
│   └── components/channels/
│       ├── ~ ChannelsShell.svelte      Mounts the workbench by active workspace
│       ├── ~ CompetitorsView.svelte    Mode selection, filters, signals and reset
│       └── competitors/
│           ├── + Registry.svelte       Identity editor, watchlists and profile history
│           ├── + Landscape.svelte      Position map, assessment history and advisor
│           ├── + Benchmarks.svelte     Method controls, comparability table and references
│           ├── + Gallery.svelte        Outliers and earlier/later snapshot comparison
│           ├── + Intelligence.svelte   Mechanism review, counterexamples and supply matrix
│           ├── + Transfer.svelte       Adaptation editor, originality checklist and undo
│           └── + Evidence.svelte       Provenance, skill references, public notes and packets
└── verification/
    ├── ~ README.md                     Local test instructions
    ├── ~ channels-v27-browser-smoke.mjs Opens the evidence mode for the existing CTR test
    ├── + competitors-v32.test.ts       Domain fixtures, boundary conditions and lifecycle tests
    ├── + competitors-v32-browser-smoke.mjs  Isolated browser walkthrough
    └── + competitors-v32-browser-results.json  Captured browser assertions
```

The existing V27 harness also regenerates `verification/channels-v27-browser-results.json`. Local screenshots are in `verification/screenshots/competitors-v32-observatory/` as `board-1920.png`, `board-1440.png`, `board-1280.png` and `board-960.png`.

## Verification

| Command                                | Result                                                                                             |
| -------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `npm test`                             | 562 passed, including 21 V32 domain tests.                                                         |
| `npm run check`                        | Svelte and TypeScript reported zero errors and zero warnings.                                      |
| `npm run format:check`                 | Passed. The scoped Git diff also passed its whitespace check.                                      |
| `npm run lint`                         | Passed with zero warnings allowed.                                                                 |
| `npm run test:routes`                  | 89 route checks passed on an isolated rerun. The first run timed out during app shell compilation. |
| `npm run test:competitors-v32:browser` | 40 checks passed on the production build with `VAS_BROWSER_MODE=preview`.                          |
| `npm run test:channels-v27:browser`    | 13 checks passed across the existing Channels views.                                               |
| `npm run build`                        | The static frontend built successfully. Vite warned about minified chunks above 500 kB.            |

A development reload interrupted one extended browser run during compilation. The final browser runs used the static production build after compilation finished. Both suites reported zero uncaught errors and zero off-origin requests.

The [Competitors browser results](../verification/competitors-v32-browser-results.json) record the individual checks. The walkthrough uses an isolated headless Chrome profile against localhost. It checks the desktop layout at 1920 × 1080, 1440 × 900 and 1280 × 800 along with the compact 960 × 640 layout, keyboard activation, profile management, comparison holds, packet review, workspace isolation and reset.

## Limits and future integration

- The workbench uses in-memory fixtures and a fixed evaluation clock. New profiles start without performance samples. Manual V27 public notes stay outside the quantitative dataset. A reload clears local changes.
- Reviewers see synthetic thumbnail studies. No third-party media is fetched or copied. Profile history and packaging evidence are paired observations. They cannot establish what caused performance or whether a post was deleted.
- These source checks, reviewer labels and originality checks model an editorial process. They provide no legal clearance, authenticated approval or production enforcement. The narrow layout uses vertical scrolling and scrollable tables.
- Skills & Tools retains capability ownership. `channel-positioning-uvp-skill`, `trend-adaptation-skill` and `creator-experimentation-learning-loop-skill` are read-only registry references. No certified external benchmark or confounder service is bound. The comparison and advisory rules run locally.
- **Out of scope** for this frontend delivery are authorized data connectors, persistence and deletion enforcement, production Governance and identity services, certified AI execution and receiver-side acceptance or synchronization. Those integrations need independent validation before real data or decisions can be used.
