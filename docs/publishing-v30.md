# Channels / Publishing V30

**Frontend rehearsal · 17 December 2026**  
Open **Channels → Publishing** at `/channels/publishing`. The workbench uses local fixtures, an injected clock and in-memory history. All approvals, transfers and platform observations are simulations. Refreshing the application clears this session.

## Try the release lifecycle

1. In **AI Learning Demo**, open **New Release Package**. Select **Confirm new occurrence** for the verified video. This creates a separately reviewed rehearsal of a redistribution.
2. In **Release Assembly**, choose **manual**. Review the caption, visibility and route, then **Lock revision**. Open **Approval Review** and select **Simulate publish authorization**.
3. In **Delivery**, prepare the manual handoff and export the JSON manifest. Acknowledge the handoff. Enter the displayed channel ID, the simulated time and visibility, and a supporting reference. Attest to completion. **Verification** should show **User confirmed**.
4. Use **Simulate matching observation** to evaluate independent fixture evidence. After all required fields match, inspect **Proof JSON** and **Analyze handoff**. Neither button submits data to another service.
5. Open **Correction** to prepare and review a proposal. Reviewing a correction leaves the publication unchanged.

For current Distribution data, approve `DST-024@v2` for intent preparation in **Channels → Distribution**, select the master video and prepare its intent. Return to Publishing through the sidebar in the same session. Choose **New Release Package → Compile draft**. The actual handoff is held before its Calendar window. The local clock starts at 18:00 UTC on 13 December 2026. The master slot opens at 15:00 UTC on 14 December.

## A. Repository audit

The existing Channels route group exposes Overview, Connected Channels, Distribution, Publishing, Audience, Competitors and Operations. The workbench occupies one route with eight in-place modes. The sidebar remains the global navigator.

| Inspected area                                                                                                                                          | Reused behavior or constraint                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/routes/channels/`, `src/lib/channels/navigation.ts`, `src/lib/components/channels/ChannelsShell.svelte`, `src/lib/components/shell/Sidebar.svelte` | Route ownership, app shell, shared workspace label, focus and existing navigation                                                                                              |
| `src/lib/channels/domain.ts`, `fixtures.ts`, `workspace.svelte.ts`, V27 Publishing view                                                                 | Existing asset, rights, metadata, account, Calendar, authorization, publication, receipt and incident records. The older release fingerprint lacks attachment-order semantics. |
| Connected Channels V28 domain and resolver inputs                                                                                                       | Destination registration, account identity, workspace grants, operation-specific snapshots, restriction and freshness evidence                                                 |
| Distribution V29 domain, fixtures, engine and views                                                                                                     | Approved bindings, variants, source revisions, prerequisite state, lifecycle events, intent ID calculation and Calendar requests                                               |
| `src/lib/analyze/domain.ts`, `src/lib/ai-system/registry.generated.ts`, `src/lib/script/models.ts`, shared modal and integration session                | Read-only publication reference, skill metadata, recursive freezing, modal focus and workspace label                                                                           |

### Why the rehearsal is separate

Distribution starts with the AI Memory plan under review. The requested seven historical states cannot all be produced from the current handoffs. The rehearsal uses separate `DEMO/` occurrences, explicit historical prerequisite assumptions and local windows. It never marks a Distribution plan approved or replaces missing metadata with another revision. The approval and platform simulations are recorded as synthetic evidence. Imported intents always use the current Distribution lifecycle and dependencies.

| REL-024 | Destination    | Starting state and useful checks                                                                                                                                      |
| ------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RP-001  | YouTube Master | Upload complete, processing. Request cancellation and then simulate completion to inspect possible exposure.                                                          |
| RP-002  | YouTube Shorts | Verified within fixture scope. Try a visibility mismatch, duplicate identity, proof policy change or withdrawal.                                                      |
| RP-003  | Instagram Reel | Draft blocked by missing rights and other upstream checks.                                                                                                            |
| RP-004  | TikTok         | Prior manual handoff, awaiting confirmation. The pinned metadata revision is missing and the destination requires review. A new handoff stays blocked.                |
| RP-005  | X Thread       | Awaiting approval with missing capability evidence. The source title describes six posts. The isolated recovery exercise models five and preserves three known posts. |
| RP-006  | LinkedIn       | User attestation followed by matching synthetic platform evidence.                                                                                                    |
| RP-007  | Substack       | Response lost. The draft source lacks a required caption. A synthetic external ID alone leaves proof incomplete.                                                      |

## B. Architecture decisions

- **Ownership.** Distribution supplies intent and approved references. Publishing owns release assembly, local dispatch controls and evidence comparison. Media stays in the library. Connected Channels owns route evidence. Calendar owns the slot. The existing Channels dataset holds the Governance projections, publication registry, receipt references and Operations incidents.
- **Identity.** A batch groups packages. Each package has an intended occurrence and successive frozen revisions. A logical operation is keyed by workspace, occurrence and destination. Attempts have distinct IDs and retain their revision, authorization, evidence and prior attempt reference. A deliberate redistribution needs a new occurrence.
- **Payload.** The `vas.release/1` material projection uses UTF-8, canonical JSON and Web Crypto SHA-256. Object keys and set-like evidence lists are sorted. Attachments, carousel items, subtitles and thread segments retain order. Source, metadata, account, destination, visibility, delivery route, adapter and material schedule settings are included. Internal notes, selection, progress, receipt times, readiness observations and the authorization itself stay outside the fingerprint. Missing media digests produce a warning. The fingerprint identifies a payload and cannot establish identity, authority or remote byte equality.
- **Preflight.** The selector checks workspace, intent, identity, source, media, optional digests, metadata, rights, integrity, accessibility, disclosures, platform, dependencies, timing, holds and authorization. Missing mandatory evidence blocks dispatch. A locked revision can still lack an applicable authorization. Authorization is bound to the revision, fingerprint, workspace, destination, route, action, window and validity interval. Dispatch re-evaluates the current gates before claiming an attempt synchronously.
- **Scheduling.** Confirmed unambiguous UTC slots retain Calendar timezone information. The fixture assigns a one-hour window to a slot without an end time. Immediate rehearsals run from one hour before the fixture clock through four hours after it. Strict and bounded grace windows are evaluated locally. An expired window can produce a downloadable Calendar request. No scheduler wakes up or publishes.
- **Delivery.** A claim or a publication record locks repeat delivery for the occurrence. A changed route or fingerprint cannot clear an outstanding attempt. Failure reports and missing responses require reconciliation. A confirmed absence or cancellation can permit a separately authorized retry. Upload completion, processing, cancellation requests and publication remain distinct.
- **Evidence.** Receipts carry event and observation times, origin, operation, attempt, destination and supporting references. Stable duplicate events are ignored. Older observations stay in history. Conflicting identities and ambiguous ordering require investigation. Manual evidence stays user-reported until an independent fixture observation meets the versioned scope. Proof includes required and optional fields, Unicode-normalized titles, UTC time and a one-second video tolerance. Withdrawal, restriction and changed policy require renewed review.
- **Recovery.** An ordered thread has component IDs and linked publications. A lookup can link the fourth post. The fifth still requires review. The board offers no batch replay. Corrections retain rationale, affected records, capability preview and separate review decisions. The Operations handoff references the operation and trace. An eligible Analyze export contains lineage and proof references.

## C. Feature coverage

| Status                       | Features                                                                                                                                                                                                                                                                      |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Complete in the frontend     | Eight contextual modes, search, batch and destination filters, board/list/timeline, scoped selection, draft edits, Undo/Redo, frozen history, material diffs, dispatch guards, reference-only JSON export, receipt ledger and field comparison                                |
| Simulated                    | Seven-package rehearsal, Governance decisions, local clock, upload stages, cancellation race, user evidence, platform observations, incident creation, correction review and Analyze handoff                                                                                  |
| Partial                      | Format-specific previews, cross-release impact, scheduling policies, approval review, composite recovery and advisory guidance. The advisor uses local rules. Campaign context follows the selected batch. Choosing another destination requires a separate approved binding. |
| Blocked by available data    | Several current channel and capability references, absent ordered thread segments on a current intent, unconfirmed slots, missing metadata, rights or dependent anchor evidence. Assisted delivery requires an eligible fixture route.                                        |
| Unsupported in this frontend | Media packaging, actual external scheduling, resume protocols, external platform writes, independent live verification, destructive changes and background processing                                                                                                         |
| Deferred                     | Durable operation claims and audit storage, real authorization and identity checks, native adapters, detailed cross-release reliability analysis, comprehensive downstream impact traversal and per-component dispatch                                                        |

## D. File changes

```text
src/lib/
├── channels/
│   ├── navigation.ts                   Updated Publishing search description
│   ├── workspace.svelte.ts             Session repository and reset
│   └── publishing/
│       ├── contract.ts                 Intent intake, hashing, revisions and authorization
│       ├── checks.ts                   Current evidence and blocking findings
│       ├── evidence.ts                 Event reduction, proof, Analyze and Operations references
│       ├── fixtures.ts                 Isolated historical rehearsal
│       └── repository.ts               Drafts, attempts, registry, recovery and proposals
└── components/channels/
    ├── ChannelsShell.svelte             Mount and scope the workbench
    ├── PublishingView.svelte            Selection, filters, modes and compilation dialog
    ├── PublishingV27View.svelte         Preserved legacy fixture walkthrough
    └── publishing/
        ├── Artwork.svelte              Local decorative SVG for the demo
        ├── Board.svelte                Portfolio, stages, list, timeline and advisor
        ├── Details.svelte              Inspectors, actions and contextual evidence
        └── workbench.css               Scoped responsive layout and focus styling
verification/
├── publishing-v30.test.ts             Domain and transition regressions
├── publishing-v30-browser-smoke.mjs    Local browser workflow
├── publishing-v30-browser-results.json Recorded browser results
├── channels-v27-browser-smoke.mjs      Opens the preserved V27 walkthrough
├── channels-v27-browser-results.json   Compatibility run in development mode
└── README.md                           Test instructions
docs/
├── BUILD_LEDGER.md                     Release entry
└── publishing-v30.md                   This report
README.md                               Workbench entry point
package.json                            Test and formatting coverage
```

The publishing folders, legacy view file, V30 verification files and this report are new. Existing route files and pinned dependencies stayed unchanged. No new server code, credentials or packages were introduced.

## E. Verification

| Command                                           | Result                                                                                                                |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `npm run check`                                   | Passed SvelteKit sync and Svelte diagnostics with the strict TypeScript configuration. Zero errors and zero warnings. |
| `npm run lint`                                    | Passed ESLint with zero warnings allowed.                                                                             |
| `npm run format:check`                            | Passed the configured Prettier checks.                                                                                |
| `node --test verification/publishing-v30.test.ts` | Passed 17 Publishing tests including negative paths and a V29 manual handoff.                                         |
| `npm test`                                        | Passed 517 tests, including the 17 Publishing tests.                                                                  |
| `npm run test:routes`                             | Passed 89 HTTP route checks.                                                                                          |
| `npm run test:publishing-v30:browser`             | Passed all 31 checks. [Browser results](../verification/publishing-v30-browser-results.json)                          |
| `npm run test:channels-v27:browser`               | Passed all 13 compatibility checks. [Legacy results](../verification/channels-v27-browser-results.json)               |
| `npm run build`                                   | Static site built. Vite reported bundles larger than 500 kB after minification.                                       |

The project has no separate component test script. The browser suite exercised the mounted components in isolated headless Chrome. It opened an approved Distribution handoff, inspected the generated manifest blob, distinguished attestation from proof, simulated interruption and recovery, reviewed a correction and checked that a new draft cannot inherit a prior revision's verified state. It also checked dialog dismissal with Escape, mixed Arabic and English text, workspace changes, console exceptions and off-origin requests. The manifest check intercepted the download before writing a file. It did not test an operating system save dialog.

Visual inspection covered 1920×1080, 1440×900, 1280×800 and 960×640. The desktop puts the portfolio and advisor beside the board. At narrower widths they move beneath it. Captures are local, Git-ignored outputs in `verification/screenshots/publishing-v30-board/`. These checks cover selected interactions and layouts. A full keyboard and assistive technology audit remains open.

## F. Remaining limitations

Everything operates inside one frontend session. The local claim protects the active repository only. A refresh, other process or separate browser tab cannot share that lock. The evidence ledger is in memory. Approvals, channel capabilities, publication IDs, delivery timing and receipts are synthetic. Analyze receives a downloadable reference, with no automatic ingestion or live performance data. A user report alone cannot verify a publication.

The UI references eight entries from the generated skill registry. The preflight checklist and related scripts remain historical metadata with unverified runtime capabilities. No skill execution, external adapter, OAuth, resumable upload, durable scheduler, live webhook, remote correction or deletion is included.
