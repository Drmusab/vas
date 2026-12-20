# Channels / Audience V31

Open **Channels → Audience** at `/channels/audience` and choose **AI Learning Demo**. This frontend rehearsal tracks individual questions from import through editorial review. It never contacts a platform. Reloading the application resets the synthetic session.

## Walkthrough

1. Select **INT-041**. In **Content Context**, inspect the Short, the published caption and its scope. Return to **Community Focus** and choose **Use description**, then **Review response**.
2. Read the response and the current restrictions. Choose **Approve draft**, then **Authorize manual handoff**. Use **Simulate event → Reply** to see why the same text now needs a fresh review.
3. Review and authorize again. Choose **Simulate lost response**. Switching to Direct leaves the attempt locked. Choose **Matching reply found** to close it or **Confirmed absent** to allow a newly reviewed manual rehearsal.
4. For **INT-043**, inspect the viewer’s 04:25 observation. In **Feedback Bridge**, check the context and privacy box, create a Research Lab packet, stage it and simulate acceptance. The investigation remains open. Record the published description reference to document what was checked. A follow-up is an unsent draft.
5. For **INT-046**, preview a broad rule in **Moderation Review**. It would affect useful criticism. For **INT-048**, use the Story Intelligence excerpt, stage a handoff, then choose **Expire retention**. Inspect the withdrawn packet and **Coverage & Reliability** log.

## A. Repository audit

| Area inspected                                                                                                                                | Existing responsibility and decision                                                                                                                                                                                                                         |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/lib/channels/navigation.ts`, `workspace.svelte.ts`, `src/lib/components/channels/ChannelsShell.svelte` and `ChannelsAudienceView.svelte` | The shell already owns navigation, workspace state and seven routes. The old Audience page combined metric inspection with a small list of redacted examples. Keep the route and replace that list with one queue.                                           |
| `src/lib/channels/domain.ts`, `fixtures.ts`, `engine.ts`                                                                                      | Adapt `AudienceInteractionRef` rows and preserve `ChannelMetricSnapshot`, validation, freshness, denominator checks and `CrossModuleHandoffPreview`. The legacy rows lack complete native thread identity and qualifying events. They remain marked partial. |
| `src/lib/channels/publishing/{contract,fixtures,repository,evidence}.ts`, `PublishingView.svelte` and the Distribution V29 domain and engine  | Publishing owns records, release attempts, frozen payloads and verification. The earlier demo loaded only after a visit to Publishing. Both views now use the same guarded initializer. No separate Audience publication store is needed.                    |
| `src/lib/channels/connected-channels-v28-{domain,engine,fixtures}.ts`                                                                         | Consume destination identity, workspace binding, primary connection, credential projection, read grant and operation snapshots. Read access cannot authorize a reply. V28 lacks permitted private messaging and comment enforcement for this rehearsal.      |
| `src/lib/ai-system/domain.ts`, `context-governance-budget-engine.ts`, `context-memory-v24-domain.ts`, `registry.generated.ts`                 | Reuse the operation contract, exact authority mode and permission evaluator for a local staging policy. No context promotion, model execution, new skill registration or orchestration runtime.                                                              |
| Analyze Audience V17 and the Research, Story Intelligence, Studio, Series and Library surfaces                                                | Analyze owns audience-level inference and cohorts. Editorial modules own their artifacts. The shared handoff is a proposal. No universal receiving-module resolution callback or verified time map was available.                                            |

The Skills Map snapshot supplies metadata for `story-comment-mining-skill`, `loyalty-loop-architect-skill`, `topic-from-daily-pain-skill`, `audience-sentiment-simulator-skill` and `story-analytics-feedback-skill`. The advisor exposes their registry status. The deterministic validators in Audience are ordinary frontend functions. Runtime readiness is unverified. No referenced scripts run.

## B. Architecture decisions

**Scope and identity.** Audience owns interaction triage, editorial drafts and evidence packets. The native key combines workspace, platform, destination, namespace and external ID. Handles and text never identify people across platforms. A newer edit supersedes an earlier body. Duplicate, older and conflicting observations have separate outcomes. The queue counts incoming objects. Several attention filters can match the same interaction.

**Conversation and context.** A snapshot includes the scoped conversation key, ordered member revisions, receipt IDs and completeness flags. Missing parents, partial pages, cycles, unavailable content and orphan replies block rehearsal. Imported text renders as text. The source lens resolves verified publication identity, the exact recorded attempt, destination, account and source revision. It preserves the viewer’s timestamp separately from verified media time.

The repository identifies the series as AI Systems. The rehearsal uses `ST-024@v7`, `DST-024@v2`, `REL-024`, `PUB-RP-002` and `RP-002@r1`. The master is processing. The verified YouTube Short is 54 seconds long, so 04:25 cannot identify a segment. The synthetic artwork illustrates the publication. There is no playable local source. Release claim IDs and metadata show what was published. They do not independently prove a factual claim.

**Review and authority.** Local edits increment a revision, including undo and redo. Saved versions can be compared. The SHA-256 review binds the exact material, recipient, occurrence, evidence, thread, delivery mode, capability, reviewer and policy. Review is separate from a one-hour simulated human staging authorization. Eligibility is recalculated at the point of action. Custom text is editable and saveable. Only the attributed published description or the English or Arabic clarification template can pass the wording gate. This conservative allowlist limits unsupported commitments and disclosures.

**Clock and collisions.** The injected clock starts three hours after the repository clock, after the verified rehearsal. A demo YouTube comment policy starts at native creation and lasts 24 hours. The LinkedIn demo has no time limit but still requires all other checks. Other policies can be unavailable or inapplicable. Refresh cannot renew a response window. A stale or failed import holds review. These times are illustrative local rules.

The logical response key survives draft and route changes. A synchronous local claim records an attempt before its simulated outcome. Unknown results block retries, including route switches. A matching observation confirms the attempt. Confirmed absence preserves the previous attempt and requires renewed review. A separate follow-up occurrence needs a reviewed resolution. This lock covers one in-memory session only.

**Moderation and handoffs.** Criticism and possible errors are protected during broad rule previews. Only local retain and escalation reviews are available. Enforcement has no authorization. The packet preserves an observation, reviewer interpretation, optional counter-observation, scope limits, source references, destination and privacy decision. A shared preview carries a pointer and limitations. The private fixture permits one prewritten anonymized excerpt for Story Intelligence only. No private message is sent. Acceptance records investigation. Closure requires a checked published metadata reference for Research or a documented insufficient-evidence outcome. Neither implies an external correction or contact.

**Reliability and retention.** The imported total is deduplicated. The six small bar groups show hourly observations over the last six hours. Time filters use observation time. No compatible expected count exists, so coverage stays unknown. The ratio validator requires a positive same-scope denominator, completed pagination and consistent counts. Native metrics retain nulls, genuine zeroes and distinct denominators.

Private examples expire after 24 hours and public examples after seven days from initial observation. Removal conservatively clears the affected thread, notes, drafts, undo, redo, earlier bodies and reviews, then withdraws dependent packet excerpts, resolution projections and shared previews. A tombstone prevents stale reimport. Attempt references and non-content lifecycle events remain. The demo does not export private material or recall external copies.

## C. Feature coverage

| Status      | Coverage                                                                                                                                                                                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Complete    | Existing navigation, eight local work modes, native snapshot inspection, scoped import deduplication, queue filters and sorting, local edits, revision comparisons, binding and expiry checks, unknown-result lock and coverage guard.                        |
| Simulated   | Native events, account restrictions, clock, review, authorization, manual receipts, reconciliation, feedback decisions, resolution references and in-memory retention.                                                                                        |
| Partial     | Flat thread display with graph checks, fixture classifications, bilingual templates, source candidates, claim evidence limited to published metadata, redaction limited to a reviewed example, local moderation impact, Operations handoff through a preview. |
| Blocked     | Unverified custom claims and promises, unresolved or stale revisions, unauthorized routing, missing grants, unresolved outcomes, broad enforcement and reuse of expired material.                                                                             |
| Unsupported | Direct replies, private message dispatch, live chat import, verified segment navigation without a time map, remote moderation and platform-wide coverage estimates.                                                                                           |
| Deferred    | Advanced multilingual review, multi-observation semantic deduplication, detailed receiving-module lineage, external identity verification, durable locking and access enforcement.                                                                            |

## D. File changes

New files and their responsibilities

```text
src/lib/channels/audience/
├── domain.ts             Interaction, review, attempt, receipt and packet types
├── registry.ts           Identity, intake, thread checks, triage and lifecycle
├── fixtures.ts           Rehearsal observations and native event controls
├── context.ts            Publication pinning and timestamp validation
├── response.ts           Drafts, review, policy, eligibility and reconciliation
├── feedback.ts           Projections, handoff transitions and moderation
├── view.ts               Local modes, labels and formatting helpers
└── workspace.css         Scoped layout, focus states and responsive panels
src/lib/components/channels/audience/
├── Signals.svelte        Retained native metric and comparability inspector
├── Conversation.svelte   Thread, editor, review, attempts and receipts
├── Lens.svelte           Publication, evidence and contextual guidance
├── Safety.svelte         Impact and local moderation decisions
└── Bridge.svelte         Destination selection, privacy and resolution tracker
verification/
├── audience-v31.test.ts               Deterministic domain checks
├── audience-v31-browser-smoke.mjs     Local browser workflow
└── audience-v31-browser-results.json  Recorded checks
docs/
└── audience-v31.md       Implementation report and walkthrough
```

Modified files

| File                                                                                                 | Change                                                                                                  |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `src/lib/components/channels/ChannelsAudienceView.svelte`                                            | Composes the workbench, filters and fixture controls.                                                   |
| `src/lib/components/channels/ChannelsShell.svelte`                                                   | Keys the view by workspace and prevents duplicate inspectors.                                           |
| `src/lib/components/channels/PublishingView.svelte`                                                  | Calls the shared rehearsal initializer. The existing Publishing artwork is reused without modification. |
| `src/lib/channels/workspace.svelte.ts`                                                               | Owns the demo session, resets it with Channels and removes expired legacy rows from history.            |
| `src/lib/channels/publishing/fixtures.ts`                                                            | Initializes shared rehearsal history once per dataset.                                                  |
| `src/lib/channels/publishing/contract.ts`                                                            | Extracts the canonical digest helper while retaining release fingerprint inputs.                        |
| `verification/channels-v27-browser-results.json`, `verification/publishing-v30-browser-results.json` | Refreshed the compatibility check results.                                                              |
| `verification/channels-v27-browser-smoke.mjs`                                                        | Opens Native Signals before checking legacy metric semantics.                                           |
| `package.json`                                                                                       | Adds the browser command and includes the unit tests and report in existing quality checks.             |
| `README.md`, `docs/BUILD_LEDGER.md`, `verification/README.md`                                        | Add entry points and verification instructions.                                                         |

Preserved under `/channels/` are `overview`, `connected-channels`, `distribution`, `publishing`, `audience`, `competitors` and `operations`. No new route, dependency, lockfile change, platform adapter or backend is required.

## E. Verification

| Command                                         | Outcome                                                                                                                        |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `npm run check`                                 | SvelteKit sync and Svelte/TypeScript checks passed with zero errors or warnings.                                               |
| `npm run format:check`                          | Passed after formatting the generated Channels V27 results file.                                                               |
| `npm run lint`                                  | Passed with zero warnings allowed.                                                                                             |
| `node --test verification/audience-v31.test.ts` | 24 domain checks passed, including grant withdrawal and retention.                                                             |
| `npm test`                                      | All 541 tests passed.                                                                                                          |
| `npm run test:routes`                           | 89 route shells passed.                                                                                                        |
| `npm run test:channels-v27:browser`             | 13 existing checks passed, including metric comparability.                                                                     |
| `npm run test:publishing-v30:browser`           | 31 checks passed, including revision locks and unknown outcomes.                                                               |
| `npm run test:audience-v31:browser`             | All [28 browser checks](../verification/audience-v31-browser-results.json) passed, including the empty-workspace metric guard. |
| `npm run build`                                 | Static production build succeeded. Vite warned that some minified chunks exceed 500 kB.                                        |

The isolated Chrome suite exercises the actual Svelte components through the existing browser harness. It checks the queue, keyboard access, authorization, new replies, lost outcomes, redaction, withdrawal, failed refresh, workspace changes and metric semantics. The harness checks for off-origin requests, API calls and uncaught runtime errors. Screenshots are generated locally at 1920×1080, 1440×900, 1280×800 and 960×640 under `verification/screenshots/audience-v31-community/`. The smaller layouts move panels below the main conversation. The page scrolls vertically.

## F. Remaining limitations

All audience data, policy versions, authorizations, capability snapshots, handoffs and receipts are synthetic. The example set does not model every platform, language, review policy or thread structure. Demo times and policies have no verified external applicability. The only resolved reference shown for Research is the published description already available in VAS. There is no evidence of independent investigation or remediation in another service.

The browser holds the session in memory. The removal walkthrough invalidates local projections and history. It cannot guarantee secure erasure, prevent independent sessions from racing, enforce compliance or withdraw an external copy. A future runtime would need separately authorized platform adapters, secure persistence, identity and permission enforcement, durable action claims, receiving-module receipts and independently verified policies. None are part of this change.
