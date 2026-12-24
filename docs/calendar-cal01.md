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
