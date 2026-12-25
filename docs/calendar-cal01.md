# VAS — Calendar (`CAL-01`): Approved Architecture Contracts & Slice 0.1 Safety Closure

This record locks the four architectural decisions approved following the `CAL-01` Slice 0 audit and documents the `SLICE 0.1` critical safety hotfix closing the authorization rebinding defect before `SLICE 1` begins.

## Approved Architecture Decisions (`D1`–`D4`)

### `D1` — Canonical Calendar Ownership

- A single `ProductionSession`-retained Calendar repository is the sole canonical owner of scheduling slots and permitted windows (`SLICE 1+`).
- Do not introduce two writable scheduling repositories.
- Legacy Channels V27 fixture events (`ChannelsFixtureDataset.calendarEvents`) are consumed strictly through an isolated, read-only compatibility adapter.
- All scheduling references use stable scoped identities and revision-pinned pointers.
- Publishing retains immutable window snapshots inside each frozen release revision.
- Changing a Calendar window must never rewrite an approved release snapshot or transfer/rebind its existing authorization; un-dispatched approved releases are invalidated/suspended until a new revision is created and freshly authorized by a human reviewer.

### `D2` — Strict Workspace Isolation

- Exact `workspaceId` (and `projectId` where applicable) matching is mandatory across all Calendar, Channels, Distribution, Publishing, and Runway reads and commands.
- Legacy demo workspace IDs (`ws-ai-learning-demo`, `ws-medical-media`) are never implicitly mapped to real session workspaces (`vas-workspace`, `medical-media`, or newly created workspaces).

### `D3` — Project Milestones & `ProjectBundleV1` Compatibility

- `MilestoneTarget` (`src/lib/workspaces/catalog.ts`) remains a date-only (`YYYY-MM-DD`) entity for now.
- `ProjectBundleV1` (`schemaVersion: 1` in `src/lib/workspaces/bundle.ts`) remains strictly backwards-compatible with zero schema extension or migration in `SLICE 0.1` / `SLICE 1`.
- Timed publishing events and permitted release windows belong exclusively to the Calendar scheduling contract.

### `D4` — Unified Temporal Policy

- Confirmation and handoff fail closed (hard block) on:
  - unresolved DST folds (`dstAmbiguous`),
  - nonexistent local times (spring-forward gaps),
  - invalid or missing IANA timezones, and
  - inconsistent local-to-UTC offsets.
- Explicitly resolved instants may proceed only after validating their IANA zone, offset consistency, and provenance.
- Channel/target-audience timezones remain explicitly `Unknown` (`null`) until configured by the user; platform-wide timezone defaults are never inferred.

## `SLICE 0.1` — Critical Safety Hotfix Summary

- **Reproduced defect:** `ChannelsWorkspaceController.linkCalendarEventToRelease` mutated `ReleasePackage.calendarEventRef` in place on locked/authorized revisions (e.g., `REL-ST024-YT-r1`), skipped read-only/scope/revision guards, and silently overwrote `ReleaseAuthorizationBinding.releaseFingerprint` to keep stale authorization valid.
- **Implemented controls (`src/lib/channels/engine.ts`, `src/lib/channels/workspace.svelte.ts`, `src/lib/channels/publishing/checks.ts`, `src/lib/components/channels/{PublishingV27View,PublishingView,publishing/Details}.svelte`):**
  1. Pure D4 temporal validator `isValidIanaTimezone` & `validateCalendarEventTemporalIntegrity` rejecting invalid IANA zones, nonexistent gap times, inconsistent offsets, unresolved DST ambiguity, conflict-flagged slots, and past windows.
  2. Pure fail-closed command `linkReleaseCalendarEvent` enforcing read-only, workspace/project archive, scheduling permission, exact `(workspaceId, projectId)` scope, channel binding access level, `expectedRevision` / `expectedFingerprint` freshness, historical publication immutability, locked/authorized release rejection, and zero silent authorization fingerprint rebinding.
  3. Pure revision-branching command `branchReleaseWithCalendarEvent` creating a monotonic unlocked draft revision with a new fingerprint, preserving the prior release snapshot and historical delivery evidence untouched, and revoking un-dispatched prior authorizations without transfer.
  4. Pure invalidation helper `invalidateAuthorizationsForSchedulingChange` revoking active authorizations and suspending un-dispatched releases when a Calendar window changes while strictly preserving historical `PublicationRecord` / `PublicationReceipt` / `publishedAt` / verification evidence.
  5. Hardened `Publishing V30` `Schedule` preflight gate with IANA timezone validation and `readOnly` UI guards, plus hardened `ChannelsWorkspaceController` V27 mutation methods (`guardWritable`, monotonic revision branching, audit-preserving authorization append + `findLast` lookup).

## Workspace production bookings

The workspace Calendar and global Calendar now use the same session-scoped Calendar repository. Each workspace has a month view, a day agenda, and a **Book time** action for video production, recording, editing, review, publication planning, or other activities. A booking may link to a Draft or Active project in its owning workspace.

Manual bookings are revisioned `CalendarSchedulingWindow` records with a booking kind, explicit timezone, resolved start instant, and duration. Rescheduling preserves the booking identity and updates its single canonical record. Cancelling retains its cancelled state while removing it from the active calendar views. The global calendar aggregates bookings and opens the owning workspace when a booking is selected. Project milestones and Runway schedules continue to be projected from their owners.

The booking form validates the scoped workspace and project, duration, and wall-clock time. DST folds require an explicit occurrence and invalid local times are rejected. Manual production bookings do not authorize dispatch or execution. All booking data remains in the current frontend session. The existing `ProjectBundleV1` schema is unchanged.

## `SLICE 1` — Scoped Read Model & Shared Temporal Kernel Summary

- **Shared Temporal Kernel (`src/lib/calendar/time.ts`):** Pure framework-independent temporal kernel supporting strict UTC instants, IANA timezone validation, fixed-instant vs wall-clock scheduling, DST spring-forward gap & fall-back fold detection (never silently normalizing invalid or ambiguous times), explicit offset disambiguation (`disambiguateWallDateTime`, `validateExplicitOffsetInstant`), date-only calendar validation (`YYYY-MM-DD`, leap-year accurate), timezone-aware day/month/span boundaries (including 23h/25h and 30-minute Lord Howe transitions), half-open `[open, end)` scheduling window evaluation with strict/grace policies, and injectable deterministic clocks (`createFixedClock`, `systemClock`).
- **Existing Caller Refactors (behavior-preserving):**
  - `src/lib/runway/calendar.ts`: `wallInstant` and wall-minute projection consume `resolveWallDateTime` and `utcMinuteToZonedWallMinute`.
  - `src/lib/channels/publishing/contract.ts`: `utc()` and `deadline()` consume `parseStrictUtcMs` and `evaluateSchedulingWindow` (failing closed on invalid IANA zones).
  - `src/lib/channels/engine.ts`: `isValidIanaTimezone` and `validateCalendarEventTemporalIntegrity` delegate to the shared temporal kernel.
  - `src/lib/workspaces/catalog.ts`: `isCalendarDay` and `formatCalendarDay` delegate to the shared kernel while keeping `MilestoneTarget` date-only and `ProjectBundleV1` (`schemaVersion: 1`) strictly untouched (`D3`).
  - `src/lib/workspaces/runway-calendar.ts` & `src/lib/workspaces/registry.svelte.ts`: Fixed naive `timestamp.slice(0, 10)` UTC truncation using `calendarDayInZone(timestamp, displayZone)` and fixed unscoped seeded Runway deep links so every Runway entry always links strictly to `/pre-production/production-plan/runway?workspace=...&project=...`.
  - `src/lib/channels/domain.ts` & `src/lib/channels/connected-channels-v28-domain.ts`: Added optional `configuredTimezone?: string | null` (remains explicitly `Unknown` / `null` until user-configured — `D4`).
- **Canonical Calendar Repository (`src/lib/calendar/model.ts`, `src/lib/calendar/repository-core.ts`, `src/lib/calendar/repository.svelte.ts`, `src/lib/calendar/index.ts`):**
  - Single session-scoped `CalendarRepository` retained inside `ProductionSession` (`calendarRepository(session)`), backed by pure `CalendarRepositoryCore` (starts strictly empty, zero demo fallback, zero new persistence, `detachAndFreeze` deeply frozen read projections, `createLatestLoader` guard discarding late out-of-order async responses).
- **Typed Cross-Module Projection Adapters (`src/lib/calendar/adapters.ts`):**
  - Read-only projections for Workspaces `MilestoneTarget` (zone-invariant date-only), Runway tasks & milestones (timezone-aware `displayDay`, exact scoped Runway deep link, live `ProductionSpaces.peekRunway` merge even without prior module visits), Distribution V29 intents & waves (missing/unlinked requests represented explicitly as `unresolved-request` proposals with `schedule.kind === 'unscheduled'`, never auto-confirmed), Publishing V30 `Release` & V27 `ReleasePackage` (truthful `simulated` vs `user-reported` vs `none` evidence, missing/foreign/diverged window snapshot detection), and Channel identities/timezones.
  - Isolated read-only legacy compatibility adapter (`projectLegacyChannelsCalendarFixtures`, opt-in via `includeLegacyFixtures: true`, exact `workspaceId` match only) preventing `ws-ai-learning-demo` / `ws-medical-media` fixtures from leaking into real Global or Workspace queries (`D1`, `D2`).
- **Safety Preservation (`src/lib/channels/publishing/repository.ts`):**
  - Added `invalidatePublishingAuthorizationsForCalendarChange` so schedule changes permanently revoke un-dispatched Publishing V30 authorizations (restoring prior schedule values can never silently reactivate revoked authorization in either V27 or V30 while historical delivery receipts remain untouched).
  - No new Calendar rescheduling UI or mutation workflows exposed in Slice 1.

## `SLICE 1.1` — Integration Reconciliation & Verification Summary

- **Reconciled Concurrent Modifications:** Audited all concurrent working-tree changes (`CalendarBookingDialog.svelte`, `CalendarWorkbench.svelte`, `Portal.svelte`, `IdeasHeader.svelte`, `src/lib/data/navigation.ts`, `src/lib/workspaces/navigation.ts`, `src/lib/workspaces/registry.svelte.ts`, `src/lib/calendar/{model,adapters,repository-core,repository.svelte}.ts`, `verification/calendar-booking-browser-smoke.mjs`, `package.json`, and pre-existing `docs/PROJECT_STRUCTURE.ar.md`).
- **Architecture Integrity Verified:**
  - Manual creative production bookings (`saveBooking` / `cancelBooking`) use the single canonical `CalendarRepository` retained inside `ProductionSession` with zero second scheduling writer and zero persistence invention.
  - Strict `(workspaceId, projectId)` isolation, `Draft`/`Active` lifecycle writability, `expectedRevision` freshness, and `D4` shared temporal kernel validation (`resolveWallDateTime`, `disambiguateWallDateTime`, `evaluateSchedulingWindow`) are enforced at the repository boundary.
  - Booking commands strictly reject non-booking windows, channel-bound windows, Distribution request windows, and legacy fixtures; they never confirm unresolved Distribution requests, never mutate immutable Publishing snapshots, never reactivate revoked authorizations, and preserve all historical delivery evidence.
- **Minimal Integration Corrections Applied:**
  1. `src/lib/calendar/adapters.ts`: Aligned `editability.locked` (`true`) and `readOnlyReason` on `Paused`-project bookings and `cancelled` bookings for strict read-model consistency.
  2. `src/lib/components/workspaces/CalendarWorkbench.svelte`: Distinguished manual bookings (`bookingKind` present) from non-booking `calendar-window` items on pill class, `data-agenda-source`, and `data-booking-id`.
  3. `src/lib/components/workspaces/CalendarBookingDialog.svelte`: Added `Math.round` duration extraction and inline `role="alert"` diagnostics for `nonexistent` DST spring-forward gaps and `invalid-zone` inputs alongside existing `ambiguous` DST fold disambiguation.
  4. `verification/calendar-cal01.test.ts`: Added dedicated Slice 1.1 regression test verifying `Paused`/cancelled lock parity and non-interference with channel/Distribution/Publishing/revoked-authorization/historical-receipt invariants.
- **Preserved Unrelated User Changes:** `src/lib/components/pre-production/ideas/IdeasHeader.svelte` and `docs/PROJECT_STRUCTURE.ar.md` were preserved untouched.

## `SLICE 2` & `SLICE 2.2` — Operational Scheduling, Unified Validation, Handoff Gates & App Shell Motion Stabilization

- **Unified Scheduling Validation & Conflict Index (`src/lib/calendar/validation.ts`, `src/lib/calendar/conflicts.ts`, `src/lib/calendar/handoff-gate.ts`):** Single pure validation contract consumed by Calendar, Distribution, Channels V27 (`validateCalendarReference`), and Publishing V30 (`preflight`, `intake`, `inspect`, `lock`, `authorize`, `dispatch`). Enforces exact `(workspaceId, projectId)` isolation, source revision freshness, project lifecycle writability, scheduling window bounds, `D4` DST resolution, planned dependency ordering vs actual handoff prerequisites, cycle checks, resource/channel conflicts with sibling-project redaction, current Readiness, and fresh release authorization.
- **Schedule Impact Preview & Safe Undo/Redo (`src/lib/calendar/repository-core.ts`):** Non-mutating `previewBooking`, `previewDistributionProposal`, `previewConfirmDistributionWindow`, `previewRescheduleWindow` with stale-preview rejection, explicit human confirmation, V27/V30 authorization invalidation (restoring prior schedules never reactivates revoked grants), and revision-guarded Undo/Redo that never alters immutable historical delivery evidence.
- **App Shell Motion Stabilization (`src/lib/shared/motion.ts`, `src/routes/+layout.svelte`, `src/app.css`):** Removed root-shell `translateX` / `blur` / `scale > 1` animations from `.app-shell` and `#main-content` (preserving subtle opacity transitions and local component directional animations, respecting `prefers-reduced-motion`, without global `overflow-x: hidden/clip`), and moved `.studio-rail` into normal document flow inside `.app-main` to eliminate header occlusion across all viewports.

## `SLICE 3` — Calendar Workspace UI/UX

- **Unified Views & Controls (`src/lib/calendar/view-model.ts`, `src/lib/components/workspaces/CalendarWorkbench.svelte`):** Shared Global and Workspace Calendar interface supporting **Month**, **Week**, **Day**, and **Agenda** views with shared `anchorDay`, selection, scope, display timezone (`Local` / `UTC` / configured `Channel TZ` preserving explicit `Unknown`), instant search, and project/channel/event-type/lifecycle filters.
- **Event Inspector & Interactive Time/DST Simulator (`CalendarEventInspector.svelte`, `CalendarImpactConfirmDialog.svelte`, `CalendarAttentionPanel.svelte`):** Contextual right-side Inspector displaying canonical event identity, owner/revision, multi-zone conversions, permitted window, release lifecycle/authorization/Readiness, conflicts, audit log, keyboard-accessible rescheduling, source deep links, and non-mutating Time & DST Inspector (23h spring-forward gaps, 25h fall-back folds with explicit `earlier`/`later` selection, and window bounds checks).
- **Accessibility & Constrained Drag & Drop:** WAI-ARIA semantic Month grid (`role="grid"`, roving `tabindex`, Arrow/Home/End/PageUp/PageDown), discoverable shortcuts (`M/W/D/A/L/T/[/]/?/Esc`), Escape/focus restoration, targeted `aria-live` announcements, and constrained drag-and-drop routing through `CalendarImpactConfirmDialog` and canonical owner commands.

## `SLICE 4` — Delivery Timeline & Operational Awareness

- **Delivery Timeline (`src/lib/calendar/timeline.ts`, `src/lib/components/workspaces/CalendarDeliveryTimeline.svelte`):** Integrated chronological Delivery Timeline (`Timeline` tab / `L`) grouped by `workspace`, `project`, or `channel` with collapsible lanes, 14/30/60-day horizons, Today indicator, permitted window bands, source-backed lifecycle milestones, independently toggleable `Planned / Actual / Simulated / Dependencies / Resources` layers, Manual Publishing Passport links, and Runway/Distribution dependency edges without duplicating Runway Gantt or fabricating timestamps.
- **Planned vs Actual Drift & Operational Awareness (`buildOperationalAwarenessSummary`, `CalendarAttentionPanel.svelte`):** Computes signed schedule drift strictly against each event's pinned historical planned baseline, separates confirmed delivery, user-reported evidence, simulated receipts, observed Runway checkpoints, and unavailable data, and surfaces upcoming windows, blocked handoffs, missing prerequisites, pending authorizations, stale revisions, conflicts, and passports.

## `SLICE 5` — Performance Optimization & Local Motion

- **Measured Optimizations (`src/lib/calendar/repository-core.ts`, `CalendarWorkbench.svelte`, `CalendarDeliveryTimeline.svelte`, `verification/calendar-performance-benchmark.mjs`):**
  - Bounded revision-aware LRU projection cache (`MAX = 24`) and conflict cache (`MAX = 16`) keyed by scope, range, display zone, flags, repository revision, clock, and full owner revision fingerprint; invalidated immediately on any mutation or clock change while full-scope validation always evaluates live uncached owner state.
  - Single-pass `O(N)` Month day pre-bucketing (eliminating `42 × O(N)` per-render filtering), zero-dependency row virtualization for large Timeline (`> 40` lanes) and Agenda (`> 60` rows) lists with preserved `aria-rowcount`/`aria-rowindex`, and clipped local directional range transitions (`<= 160ms`, disabled under `prefers-reduced-motion`).
  - **Measured Before → After (`Node v24.13.0`, Win32 x64, 5 reproducible datasets):**
    - Typical 24 events projection warm p50: `0.93ms → 0.01ms` (`93×` faster; p95 `2.83ms → 0.02ms`).
    - 1,000 events projection warm p50: `23.68ms → 0.01ms` (p95 `25.40ms → 0.03ms`).
    - 1,000 events range-switch warm p50: `14.53ms → 0.01ms` (cold switch `17.54ms`).
    - 1,000 events conflict evaluation warm p50: `3.20ms → 0.00ms` (p95 `3.26ms → 0.02ms`).
    - 250 dense same-day overlap conflicts warm p50: `0.77ms → 0.00ms`.
    - 1,000 timeline rows (`1,006` events): p50 `4.33ms`, p95 `6.11ms`.
    - 500 dependency references (`503` nodes, `499` edges): p50 `1.66ms`, p95 `3.09ms`.

## `SLICE 6` — Evidence-Linked Temporal Intelligence & Learning

- **Pure Intelligence Engine & Contextual UI (`src/lib/calendar/intelligence.ts`, `src/lib/components/workspaces/CalendarIntelligencePanel.svelte`):**
  - **Scheduling Health:** Scope/range/as-of/denominator-declared indicators keeping `Unknown` strictly distinct from `0`.
  - **Drift & Congestion Intelligence:** Strictly segregates `real-verified`, `user-reported`, `simulated`, and `observed-runway` populations; reuses canonical conflict findings alongside density histograms.
  - **Timing Recommendations & Predictive Durations:** Consumes linked Analyze/Strategy evidence when present and falls back to explicitly labeled `rule-based-no-telemetry` (`sampleSize = 0`) available slots when no external telemetry is imported; stage duration ranges remain `insufficient-evidence` / `Unknown` unless at least 2 real/observed samples exist.
  - **Weekly Learning Loop:** Advisory-only weekly review with deep links to canonical Analyze (`/analyze/overview`) and Strategy (`/strategy/doctrine-positioning`); accepted proposals route exclusively through `CalendarImpactConfirmDialog` and canonical owner commands.

## `SLICE 7` — Final Integration Gate Verification & Limitations

- **Verified Final Snapshot:** `PRE_SRC_SHA256 == POST_SRC_SHA256 = b73dd305d66ab66315f16d644c0d1633426cd5e5da0c30fc9024f77457231b38` (809 files); `PRE_CFG_SHA256 == POST_CFG_SHA256 = ac9034ccd104a1f8a00b7ff97609f0b041ee87f6ebcc09b18030ef58e172cc89` (110 files including `package-lock.json`).
- **Verification Evidence:** `npm run check` (`0` errors / `0` warnings), `npm run lint` (`0` warnings), `npm run format:check` (`PASS`), `npm test` (**766 / 766**, including **26 / 26** in `verification/calendar-cal01.test.ts`), fresh `npm run build`, `npm run test:routes` (**91 / 91**), all **8** browser suites (**372 / 372** checks, `0` runtime errors, `0` off-origin requests), and 20/20 viewport×route App Shell motion/overflow/occlusion checks (`1920/1440/960/748/480`).
- **Explicit Known Limitations & Deferred Capabilities:**
  - **Session-Only Persistence:** Canonical Calendar scheduling windows live in `ProductionSession` memory only (not durable across browser reloads; no new database or parallel `localStorage` store introduced).
  - **Frontend-Only / No Live Publishing:** Publishing dispatch and platform receipts remain local simulations or explicit user-reported attestations; no backend services, OAuth tokens, or external API calls.
  - **Deferred Out of Scope:** Real-time multi-user collaboration/presence sync, live tzdb/provider rule update feeds, dedicated resource capacity management module, recurring-event generation engine, and standalone Calendar backup/restore.
- **Final Gate Status:** **CAL-01 — FINAL INTEGRATION GATE: PASS**.
