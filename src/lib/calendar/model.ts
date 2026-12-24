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
}

export interface CalendarBookingRef {
  workspaceId: string;
  projectId: string | null;
  windowId: string;
  expectedRevision: number;
}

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

/**
 * Produces a strictly detached, deeply frozen copy so consumers can never mutate domain state
 * through Calendar read projections.
 */
export function detachAndFreeze<T>(value: T): Readonly<T> {
  const cloned = structuredClone(value);
  const freezeRec = (node: unknown): unknown => {
    if (node === null || typeof node !== 'object') return node;
    if (Object.isFrozen(node)) return node;
    for (const child of Object.values(node as Record<string, unknown>)) {
      freezeRec(child);
    }
    return Object.freeze(node);
  };
  return freezeRec(cloned) as Readonly<T>;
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
