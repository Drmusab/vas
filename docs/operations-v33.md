# Channels / Operations V33

Open `/channels/operations` in **AI Learning Demo**. The first case is **INC-4517**, a fictional Shorts submission with a lost response. The dashboard separates the affected delivery from independent work. Every observation, reviewer, receipt and outcome here is simulated. Reloading the application clears the session.

## Rehearse the incident

1. Select **Shorts dispatch lost its response**. In Incident Focus open a timeline event. Compare the missing acknowledgment with the independent route sample. Choose a signal to review a hypothesis. A shared symptom alone cannot confirm a cause.
2. Open **Inspect impact**. Select a dependency to see the path from the incident to the affected release and plan. **Edit master** is independent. Under **Review release consequences**, compare the Shorts hold with preparation for the long-form video. Editing a proposal leaves the release and schedule unchanged.
3. In **Recovery**, inspect the pinned delivery procedure and the containment proposal. Move to **Contained**, approve the scoped plan, then move to **Remediating**. Start **restore access** and complete the simulated step. An optional limited read permit allows audience metrics on a healthy read route. It grants no distribution rights.
4. Choose **Start retry**. A missing response blocks the attempt. Open **Reconciliation** and look up the simulated receipt. The fixture supplies proof of no external effect. Check retry eligibility and return to recovery.
5. Start the isolated retry and complete it. Inspect the new receipt. Move to **Verifying** and record verification immediately to see the pending stability check. Advance 15 minutes and record verification again. Close the case separately.
6. Draft the postmortem. Supply what worked, what failed and a preventive test. Review it, inspect the proposed fixture and stage the local preview for **AI System → Evolution Lab**. Review and schedule follow-up locally. A simulated recurrence reopens the case and preserves prior observations.
7. **Reset Operations demo** restores the selected workspace's fixtures and removes its local Operations previews. It keeps Publishing records and incoming escalation references.

## Scenario guide

| Select                                       | Expected behavior                                                                                                                                                                                                     |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| INC-4518                                     | Instagram publishing is restricted. Audience reads retain their own health and permission checks.                                                                                                                     |
| INC-FB-UNKNOWN-01                            | A lookup finds an existing object. The older Publishing record remains unchanged and another submission is blocked.                                                                                                   |
| INC-4519 and INC-4520                        | Review the shared route, acknowledge the ownership change, merge the duplicate into INC-4519 and split it again. Both timelines survive.                                                                              |
| INC-4521 and INC-4522                        | Shared provider dependency supports investigation. These independent routes can be linked.                                                                                                                            |
| INC-4517                                     | The permit expires after at most 30 simulated minutes. A missing acknowledgment on a retry also requires reconciliation.                                                                                              |
| INC-4524                                     | Approve the plan, enter remediation and complete the probe. Inspect six intervals in Reliability. A required gap needs confirmed coverage. Optional residuals need an owner. An unrecoverable interval stays visible. |
| INC-4523                                     | Finish the probe and repair, enter verification and advance 15 minutes. The consumer rejects its checkpoint. Closure stays blocked.                                                                                   |
| INC-4525                                     | Reopen a historical closure on a new contradictory observation. Only summary proof is available for the original closure.                                                                                             |
| INC-4526                                     | An expired grant blocks remediation until reviewed again.                                                                                                                                                             |
| INC-4527                                     | A missing distribution dependency has unknown impact.                                                                                                                                                                 |
| Medical Media and Empty Distribution Sandbox | The medical case has its own references. Empty coverage yields unknown reliability.                                                                                                                                   |

## Architecture and gates

- **OPS-00** reviewed the Channels shell, incident registry, connection route assessments, Publishing evidence, release fingerprints, handoff previews, Governance and the skill registry. No qualified incident execution adapter was identified. The workbench exposes this capability gap.
- **OPS-01** extends existing `ChannelIncident` entries inside the shared fixture dataset. The Channels workspace stores a separate desk per workspace for selection, filters, time and immutable reviews. On entry it incorporates new Publishing escalations. The existing seven Channels destinations remain intact.
- **OPS-02** uses a read-only impact graph and pinned local procedures. The connection engine supplies route evidence. The local reviewer records a scoped decision for rehearsal. Reconciliation uses typed fixture observations. A new procedure revision stays separate until adopted.
- **OPS-03** evaluates continuity from release revisions, binding dependencies, current publication records, manual packages, permissions and calendar windows. Review previews use the shared handoff builder. Coverage checks never fabricate missing audience records.
- **OPS-04** computes metrics and recommendations from the filtered cases, presents competing explanations and creates preventive review previews. Evolution Lab owns any future benchmark or adapter qualification.
- **OPS-05** covers strict checks, deterministic tests, production build, navigation and isolated browser workflows. See validation below.

### Rules and limitations

- Operation safety is checked at start and completion. The only retry contract covers an isolated synthetic Shorts preview with a current vertical asset, release pin and release authorization. Its maximum is two attempts with a five-minute cooldown. There is no retry-all or automated expansion.
- A local grant lasts 90 simulated minutes. Scope changes invalidate it. A new review cannot override a hard restriction. Review, limited reads, restoration and closure are separate decisions. A new contradictory observation or stale receipt blocks current verification. Historical closure stays available as a record.
- Fresh restoration and operation proof last 60 minutes. A closure review lasts 30 minutes. Applicable mandatory checks must pass together. A cause can remain unresolved. Undo and redo operate on draft text, never the audit timeline, approval ledger or attempt history.
- Summary definitions and underlying references appear when opening a metric. The window filters detection dates. Health and deadline calculations use current snapshots for scoped channels. Unknown outcomes remain in the operation denominator. Unobserved durations and estimates stay unknown. Sync and backfill project the analytics and comment read routes. Interval completeness is checked separately.
- Slack is the confirmed UTC deadline less simulation time and remaining preparation. The fixture adds a 60-minute allowance when a delivery is directly affected. The eight-hour exposure threshold is illustrative. There is no guarantee of recovery by a specific time.
- The UI uses shared VAS tokens, Svelte 5, Lucide, native controls, SVG paths and the shared modal focus helper. Local timeline and matrix scrolling keep the page within the viewport. Narrow layouts put secondary evidence in a drawer.
- The local procedures, role labels, deterministic samples and advisor rules are rehearsal data. No monitoring, OAuth, provider calls, publishing, real approval, agent execution, notification or persistent scheduling occurs. Some blocked cases intentionally have no local resolution. Production integration would require owner-issued immutable receipts, verified provider deduplication guarantees, scoped Governance decisions, persistent revision history, live health and coverage evidence, and reviewed handoff acceptance.

## File tree and responsibilities

```text
vas/
├── README.md                              Links the workspace guide
├── package.json                           Registers browser, unit, lint and formatting checks
├── docs/
│   ├── BUILD_LEDGER.md                    Records the V33 increment
│   └── operations-v33.md                  Explains the rehearsal, limits and validation
├── src/lib/
│   ├── channels/
│   │   ├── domain.ts                      Extends the shared handoff destination union
│   │   ├── engine.ts                      Resolves preview destinations to existing routes
│   │   ├── navigation.ts                  Describes the existing Operations destination
│   │   ├── workspace.svelte.ts            Scopes desk state and resets it with Channels
│   │   └── operations/
│   │       ├── domain.ts                  Types, scope identity, frozen history and selections
│   │       ├── fixtures.ts                Case enrichment, clock, procedure pins and escalations
│   │       ├── impact.ts                  Route health, dependency traversal, slack and continuity
│   │       ├── safety.ts                  Reconciliation, authorization, retries and closure rules
│   │       ├── actions.ts                 Reviewed transitions, correlation, draft edits and backfill
│   │       ├── review.ts                  Postmortems, regression candidates and proposal history
│   │       ├── selectors.ts               Filtered projections, metrics and advisor suggestions
│   │       └── workspace.css              Scoped workbench layout, statuses and responsive rules
│   └── components/channels/
│       ├── ChannelsShell.svelte            Mounts the keyed Operations view inside the shell
│       ├── ChannelsOperationsView.svelte   Coordinates nine modes, scope, clock, reset and summary
│       └── operations/
│           ├── Incidents.svelte            Queue, severity, hypotheses and duplicate review
│           ├── Dependencies.svelte         Blast radius, capability inspection and continuity
│           ├── Recovery.svelte             Procedure, scoped permits, advisor and verification
│           ├── Reconciliation.svelte       Receipt lookup, retry decisions and remote drift
│           ├── Evidence.svelte             Chronology, signal signature and source references
│           ├── Reliability.svelte          Metrics, historical intervals and blind spots
│           └── Postmortem.svelte           Review fields, fixture preview and follow-up history
└── verification/
    ├── README.md                          Explains how to repeat the checks
    ├── operations-v33.test.ts             Exercises domain behavior and safety boundaries
    ├── operations-v33-browser-smoke.mjs    Rehearses the UI in isolated Chrome
    ├── operations-v33-browser-results.json Records the most recent walkthrough
    ├── channels-v27-browser-smoke.mjs      Opens Reconciliation for the original retry guard
    └── channels-v27-browser-results.json   Records the Channels regression run
```

## Validation

| Check                                 | Observed result                                                                                                                                |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`                       | 0 errors and 0 warnings                                                                                                                        |
| `npm run lint`                        | Passed                                                                                                                                         |
| `npm test`                            | 585 passed, including 23 Operations tests                                                                                                      |
| `npm run build`                       | Static build succeeded. Vite warned about chunks over 500 kB after minification.                                                               |
| `npm run test:operations-v33:browser` | 30 checks passed against the production build. Includes the compact drawer, Escape, evidence, verification, reopening and workspace isolation. |
| `npm run test:channels-v27:browser`   | 13 regression checks passed, including the separate Facebook retry block.                                                                      |

The first route run timed out during sandboxed Vite startup. A fresh localhost run of `npm run test:routes` passed all 89 route checks, including the seven Channels destinations.

Both browser runs used isolated profiles. They reported zero uncaught runtime exceptions and zero off-origin requests. The checks exercise specific interactions and viewport boundaries. They do not establish comprehensive keyboard or screen-reader coverage.

The [Operations browser report](../verification/operations-v33-browser-results.json) and [Channels regression report](../verification/channels-v27-browser-results.json) contain individual assertions. Browser checks cover 1920 × 1080, 1440 × 900, 1280 × 800 and 960 × 640. The production walkthrough runs against the local build with `VAS_BROWSER_MODE=preview`.
