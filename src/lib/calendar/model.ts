// Canonical Calendar Domain Model & Detached Immutable Read Projections (CAL-01 Slice 1).
// Enforces D1 (single canonical Calendar repository for scheduling windows), D2 (strict workspace/project isolation),
// D3 (MilestoneTarget remains date-only; ProjectBundleV1 untouched), and D4 (unified temporal policy).

import type { ChannelDeliveryMode } from '../channels/domain.ts';
import type { MilestoneKind, ProjectStatus, WorkspaceTone } from '../workspaces/catalog.ts';
import type { SchedulePoint, SchedulingWindowSpec } from './time.ts';

export type CalendarSourceModule =
  'Workspaces' | 'Runway' | 'Distribution' | 'Publishing' | 'Calendar';

export type CalendarProvenance =
  'canonical-owner' | 'calendar-repository' | 'legacy-channels-v27-fixture';

export type CalendarIssueSeverity = 'blocking' | 'warning' | 'info';

export const bookingKinds = [
  'Video production',
  'Recording',
  'Editing',
  'Review',
  'Publication planning',
  'Other',
] as const;
export type CalendarBookingKind = (typeof bookingKinds)[number];

export interface CalendarBookingInput {
  workspaceId: string;
  projectId: string | null;
  title: string;
  kind: CalendarBookingKind;
  day: string;
  time: string;
  zone: string;
  durationMinutes: number;
  disambiguation?: 'earlier' | 'later';
  resourceRefs?: readonly string[];
}

export interface CalendarBookingRef {
  workspaceId: string;
  projectId: string | null;
  windowId: string;
  expectedRevision: number;
}

export interface CalendarWindowRef {
  readonly workspaceId: string;
  readonly projectId: string | null;
  readonly windowId: string;
  readonly expectedRevision: number;
}

export interface CalendarDistributionScheduleInput {
  readonly workspaceId: string;
  readonly projectId: string | null;
  readonly calendarRequestRef: string;
  readonly intentId?: string | null;
  readonly waveRef?: string | null;
  readonly channelRef: string | null;
  readonly title: string;
  readonly day: string;
  readonly time: string;
  readonly zone: string;
  readonly durationMinutes: number;
  readonly disambiguation?: 'earlier' | 'later';
  readonly windowPolicy?: SchedulingWindowSpec['policy'];
  readonly graceSeconds?: number;
  readonly expectedPlanRevisionRef?: string | null;
  readonly expectedBindingRevisionRef?: string | null;
  readonly resourceRefs?: readonly string[];
}

export interface CalendarRescheduleWindowInput {
  readonly title?: string;
  readonly day: string;
  readonly time: string;
  readonly zone: string;
  readonly durationMinutes: number;
  readonly disambiguation?: 'earlier' | 'later';
  readonly windowPolicy?: SchedulingWindowSpec['policy'];
  readonly graceSeconds?: number;
  readonly resourceRefs?: readonly string[];
}

export type CalendarOperationKind =
  | 'create-booking'
  | 'reschedule-booking'
  | 'cancel-booking'
  | 'propose-distribution-window'
  | 'confirm-distribution-window'
  | 'reschedule-window'
  | 'cancel-window'
  | 'publishing-handoff'
  | 'undo'
  | 'redo';

export type CalendarValidationSeverity = 'hard-block' | 'advisory-warning' | 'unknown';

export type CalendarValidationCategory =
  | 'scope'
  | 'revision'
  | 'lifecycle'
  | 'window'
  | 'temporal'
  | 'dependency'
  | 'resource'
  | 'channel'
  | 'readiness'
  | 'authorization'
  | 'source';

export interface CalendarValidationFinding {
  readonly code: string;
  readonly severity: CalendarValidationSeverity;
  readonly category: CalendarValidationCategory;
  readonly summary: string;
  readonly sourceRef: string | null;
  readonly ownerModule: CalendarSourceModule | 'Readiness' | 'Channels' | 'Governance';
  readonly remediation: string;
  readonly affectedRefs: readonly string[];
}

export interface CalendarAlternativeSlot {
  readonly label: string;
  readonly startUtcIso: string;
  readonly endUtcIso: string;
  readonly zone: string;
  readonly offsetLabel: string;
  readonly localIso: string;
  readonly day: string;
  readonly time: string;
  readonly reason: string;
  readonly tradeoff: string;
  readonly withinPermittedWindow: boolean;
}

export interface CalendarValidationResult {
  readonly ok: boolean;
  readonly operation: CalendarOperationKind;
  readonly outcome: 'valid' | 'valid-with-warnings' | 'blocked';
  readonly hardBlockers: readonly CalendarValidationFinding[];
  readonly advisoryWarnings: readonly CalendarValidationFinding[];
  readonly unknowns: readonly CalendarValidationFinding[];
  readonly evaluatedAtUtcIso: string;
  readonly evaluatedRevisions: Readonly<Record<string, string>>;
  readonly affectedRefs: readonly string[];
  readonly alternatives: readonly CalendarAlternativeSlot[];
}

export type CalendarConflictKind =
  | 'hard-exclusive-resource'
  | 'soft-resource-congestion'
  | 'unknown-resource-capacity'
  | 'hard-window-violation'
  | 'dependency-cycle'
  | 'planned-dependency-order'
  | 'handoff-prerequisite-pending'
  | 'channel-same-slot-hard'
  | 'channel-congestion-soft'
  | 'release-collision';

export interface CalendarConflictFinding {
  readonly id: string;
  readonly kind: CalendarConflictKind;
  readonly severity: 'hard-block' | 'soft-warning' | 'unknown';
  readonly summary: string;
  readonly scopeMode: CalendarScopeQuery['mode'];
  readonly ownEventRefs: readonly string[];
  readonly hasRedactedSiblingConflict: boolean;
  readonly siblingConflictCount: number;
  readonly resourceRef: string | null;
  readonly channelRef: string | null;
  readonly cyclePath?: readonly string[];
  readonly policyReason: string;
  readonly remediation: string;
  readonly suggestedAlternatives: readonly CalendarAlternativeSlot[];
}

export interface CalendarScheduleImpactPreview {
  readonly previewId: string;
  readonly operation: CalendarOperationKind;
  readonly workspaceId: string;
  readonly projectId: string | null;
  readonly targetWindowId: string | null;
  readonly previousSchedule: SchedulePoint | null;
  readonly previousPermittedWindow: SchedulingWindowSpec | null;
  readonly proposedSchedule: SchedulePoint | null;
  readonly proposedPermittedWindow: SchedulingWindowSpec | null;
  readonly validation: CalendarValidationResult;
  readonly conflicts: readonly CalendarConflictFinding[];
  readonly affectedEventRefs: readonly string[];
  readonly affectedDependencyRefs: readonly string[];
  readonly affectedReleaseRevisionRefs: readonly string[];
  readonly invalidatedAuthorizationIds: readonly string[];
  readonly suggestedAlternatives: readonly CalendarAlternativeSlot[];
  readonly expectedSourceRevisions: Readonly<Record<string, string>>;
  readonly atomicityNotice: string;
  readonly canCommit: boolean;
  readonly evaluatedAtUtcIso: string;
}

export interface CalendarAuditEntry {
  readonly id: string;
  readonly operation: CalendarOperationKind;
  readonly outcome: 'committed' | 'rejected' | 'undone' | 'redone';
  readonly workspaceId: string;
  readonly projectId: string | null;
  readonly windowId: string | null;
  readonly fromRevision: number | null;
  readonly toRevision: number | null;
  readonly invalidatedAuthorizationIds: readonly string[];
  readonly reasonCodes: readonly string[];
  readonly summary: string;
  readonly occurredAtUtcIso: string;
}

export type CalendarCommandResult =
  | {
      readonly ok: true;
      readonly window: CalendarSchedulingWindow;
      readonly commandId: string;
      readonly invalidatedV27ReleaseRevisionIds: readonly string[];
      readonly invalidatedV27AuthorizationIds: readonly string[];
      readonly invalidatedV30ReleaseIds: readonly string[];
      readonly invalidatedV30AuthorizationIds: readonly string[];
      readonly preview: CalendarScheduleImpactPreview;
      readonly auditEntry: CalendarAuditEntry;
    }
  | {
      readonly ok: false;
      readonly reasonCodes: readonly string[];
      readonly summary: string;
      readonly validation: CalendarValidationResult;
      readonly preview: CalendarScheduleImpactPreview | null;
      readonly auditEntry: CalendarAuditEntry;
    };

export interface CalendarProjectionIssue {
  readonly code:
    | 'UNRESOLVED_DST_FOLD'
    | 'DST_GAP_NONEXISTENT'
    | 'INVALID_TIMEZONE'
    | 'INCONSISTENT_OFFSET'
    | 'MISSING_CALENDAR_REQUEST'
    | 'MISSING_CALENDAR_WINDOW'
    | 'FOREIGN_CALENDAR_REFERENCE'
    | 'STALE_SOURCE_REFERENCE'
    | 'STALE_CALENDAR_WINDOW_SNAPSHOT'
    | 'WINDOW_EXPIRED'
    | 'CALENDAR_CONFLICT_FLAGGED'
    | 'UNKNOWN_CHANNEL_TIMEZONE';
  readonly severity: CalendarIssueSeverity;
  readonly summary: string;
  readonly sourceRef: string | null;
}

/**
 * Canonical scheduling window / slot entity owned strictly by the session-scoped CalendarRepository (D1).
 * Never duplicates Runway tasks, Publishing release states/receipts, or Distribution intents.
 */
export interface CalendarSchedulingWindow {
  readonly id: string;
  readonly revision: number;
  readonly workspaceId: string;
  readonly projectId: string | null;
  readonly channelRef: string | null;
  readonly title: string;
  /** Manual creative production booking. Other Calendar windows may belong to distribution. */
  readonly bookingKind?: CalendarBookingKind;
  readonly schedule: Exclude<SchedulePoint, { readonly kind: 'date-only' }>;
  readonly permittedWindow: SchedulingWindowSpec | null;
  readonly status: 'proposed' | 'confirmed' | 'cancelled' | 'past-window' | 'conflict-flagged';
  readonly sourceRequestRef: string | null;
  readonly waveRef?: string | null;
  readonly intentRef?: string | null;
  readonly planRevisionRef?: string | null;
  readonly bindingRevisionRef?: string | null;
  readonly resourceRefs?: readonly string[];
  readonly ownerModule: 'Calendar';
  readonly provenance: 'calendar-repository' | 'legacy-channels-v27-fixture';
  readonly readOnly: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CalendarScopeDescriptor {
  readonly workspaceId: string;
  readonly workspaceName: string;
  readonly workspaceTone: WorkspaceTone | null;
  readonly projectId: string | null;
  readonly projectTitle: string | null;
  readonly projectStatus: ProjectStatus | null;
}

export interface CalendarSourceLink {
  readonly module: CalendarSourceModule;
  readonly entityKind: string;
  readonly entityId: string;
  readonly revision: string;
  readonly provenance: CalendarProvenance;
  readonly deepLink: string;
}

export interface CalendarEditability {
  readonly editable: boolean;
  readonly locked: boolean;
  readonly readOnlyReason: string | null;
  readonly ownerActionHint: string;
}

export interface CalendarActualEvidence {
  readonly state: 'none' | 'simulated' | 'user-reported' | 'observed-runway' | 'unknown';
  readonly actualTimestampIso: string | null;
  readonly receiptRefs: readonly string[];
  readonly verificationState: string | null;
  readonly isSimulated: boolean;
}

export interface CalendarEventBase {
  readonly id: string;
  readonly scope: CalendarScopeDescriptor;
  readonly channelRef: string | null;
  readonly channelLabel: string | null;
  readonly channelTimezone: string | null; // null = explicitly Unknown (D4)
  readonly seriesRef: string | null;
  readonly episodeRef: string | null;
  readonly source: CalendarSourceLink;
  readonly title: string;
  readonly subtitle: string;
  readonly statusLabel: string;
  readonly editability: CalendarEditability;
  readonly schedule: SchedulePoint;
  readonly endUtcIso: string | null;
  readonly displayDay: string | null; // YYYY-MM-DD in requested displayZone, or date-only day, or null when unscheduled
  readonly permittedWindow: SchedulingWindowSpec | null;
  readonly actualEvidence: CalendarActualEvidence;
  readonly issues: readonly CalendarProjectionIssue[];
  readonly staleOrMissingSource: boolean;
}

export interface ProjectMilestoneProjection extends CalendarEventBase {
  readonly kind: 'project-milestone';
  readonly milestoneKind: MilestoneKind;
  readonly milestoneId: string;
  readonly note: string;
}

export interface RunwayItemProjection extends CalendarEventBase {
  readonly kind: 'runway-milestone' | 'runway-task';
  readonly runwayItemId: string;
  readonly lane: string | null;
  readonly critical: boolean;
  readonly protectedGate: boolean;
  readonly late: boolean;
  readonly dependencyRefs: readonly string[];
  readonly resourceRefs: readonly string[];
}

export interface DistributionRequestProjection extends CalendarEventBase {
  readonly kind: 'distribution-request';
  readonly intentId: string | null;
  readonly planRevisionRef: string;
  readonly bindingRevisionRef: string | null;
  readonly waveRef: string | null;
  readonly calendarRequestRef: string | null;
  readonly proposalState:
    'unresolved-request' | 'proposed-window' | 'confirmed-window' | 'stale-intent';
  readonly dependencyRefs: readonly string[];
  readonly pendingPrerequisiteRefs: readonly string[];
  readonly deliveryModePreference: ChannelDeliveryMode | null;
}

export interface PublishingReleaseProjection extends CalendarEventBase {
  readonly kind: 'publishing-release';
  readonly releaseId: string;
  readonly releaseRevisionId: string;
  readonly fingerprint: string | null;
  readonly deliveryMode: ChannelDeliveryMode;
  readonly lifecycleStage: string;
  readonly authorizationState: string;
  readonly calendarEventRef: string | null;
  readonly passportRef: string | null;
  readonly sourceModel: 'publishing-v30' | 'channels-v27';
}

export interface CalendarWindowProjection extends CalendarEventBase {
  readonly kind: 'calendar-window';
  readonly windowId: string;
  readonly windowStatus: CalendarSchedulingWindow['status'];
  readonly bookingKind?: CalendarBookingKind;
  readonly sourceRequestRef?: string | null;
  readonly waveRef?: string | null;
  readonly intentRef?: string | null;
  readonly resourceRefs?: readonly string[];
  readonly linkedReleaseRevisionRefs: readonly string[];
}

export type CalendarEventProjection =
  | ProjectMilestoneProjection
  | RunwayItemProjection
  | DistributionRequestProjection
  | PublishingReleaseProjection
  | CalendarWindowProjection;

export interface CalendarChannelProjection {
  readonly channelId: string;
  readonly workspaceIds: readonly string[];
  readonly displayName: string;
  readonly handleLabel: string;
  readonly platformRef: string;
  readonly configuredTimezone: string | null;
  readonly timezoneStatus: 'configured' | 'unknown';
  readonly supportsNativeExternalScheduling: boolean | null;
  readonly sourceRevision: string;
}

export type CalendarScopeQuery =
  | { readonly mode: 'global'; readonly workspaceId?: string }
  | { readonly mode: 'workspace'; readonly workspaceId: string }
  | { readonly mode: 'project'; readonly workspaceId: string; readonly projectId: string };

export type CalendarRangeFilter =
  | { readonly kind: 'day-span'; readonly startDay: string; readonly endDay: string }
  | { readonly kind: 'utc-interval'; readonly startUtcIso: string; readonly endUtcIso: string };

export interface CalendarReadQuery {
  readonly scope: CalendarScopeQuery;
  readonly range?: CalendarRangeFilter;
  readonly displayZone?: string;
  readonly includeUnscheduled?: boolean;
  readonly includeLegacyFixtures?: boolean;
  readonly includeRunway?: boolean;
  readonly includeChannels?: boolean;
  readonly includeStandaloneWindows?: boolean;
}

export interface CalendarReadCoverage {
  readonly evaluatedAtUtcIso: string;
  readonly displayZone: string;
  readonly rangeBoundsUtc: { readonly startUtcIso: string; readonly endUtcIso: string } | null;
  readonly totalInScopeCount: number;
  readonly visibleInRangeCount: number;
  readonly unscheduledCount: number;
  readonly missingSourceCount: number;
  readonly staleSourceCount: number;
  readonly sourcesEvaluated: readonly CalendarSourceModule[];
}

export interface CalendarReadSnapshot {
  readonly scope: CalendarScopeQuery;
  readonly events: readonly CalendarEventProjection[];
  readonly channels: readonly CalendarChannelProjection[];
  readonly windows: readonly CalendarSchedulingWindow[];
  readonly coverage: CalendarReadCoverage;
}

const deeplyFrozen = new WeakSet<object>();

/**
 * Produces a strictly detached, deeply frozen copy so consumers can never mutate domain state
 * through Calendar read projections.
 */
export function detachAndFreeze<T>(value: T): Readonly<T> {
  const cloned = structuredClone(value);
  const freezeRec = (node: unknown): unknown => {
    if (node === null || typeof node !== 'object') return node;
    if (deeplyFrozen.has(node)) return node;
    if (Object.isFrozen(node)) return node;
    for (const child of Object.values(node as Record<string, unknown>)) {
      freezeRec(child);
    }
    const frozen = Object.freeze(node);
    deeplyFrozen.add(frozen);
    return frozen;
  };
  return freezeRec(cloned) as Readonly<T>;
}

/**
 * Detaches and deeply freezes a projection snapshot while reusing subtrees already marked
 * deeply frozen by `detachAndFreeze` / `freezeDetached`, avoiding redundant `structuredClone` overhead.
 */
export function freezeDetached<T>(value: T): Readonly<T> {
  const walk = (node: unknown): unknown => {
    if (node === null || typeof node !== 'object') return node;
    if (deeplyFrozen.has(node)) return node;
    if (Array.isArray(node)) {
      const copy = new Array(node.length);
      for (let i = 0; i < node.length; i++) {
        copy[i] = walk(node[i]);
      }
      const frozen = Object.freeze(copy);
      deeplyFrozen.add(frozen);
      return frozen;
    }
    const proto = Object.getPrototypeOf(node);
    if (proto !== Object.prototype && proto !== null) {
      return detachAndFreeze(node);
    }
    const out: Record<string, unknown> = {};
    const keys = Object.keys(node as Record<string, unknown>);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      out[k] = walk((node as Record<string, unknown>)[k]);
    }
    const frozen = Object.freeze(out);
    deeplyFrozen.add(frozen);
    return frozen;
  };
  return walk(value) as Readonly<T>;
}

/**
 * Deterministic stable event identity derived strictly from (kind, workspaceId, projectId, sourceId).
 */
export function calendarEventId(
  kind: CalendarEventProjection['kind'],
  workspaceId: string,
  projectId: string | null,
  sourceId: string,
): string {
  return `cal:${kind}:${workspaceId}:${projectId ?? 'ws'}:${sourceId}`;
}
