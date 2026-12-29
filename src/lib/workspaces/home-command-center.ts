// Canonical Pure Read-Model & Intelligence Engine for VAS Home & Workspace Command Center (HWC-01).
// Consolidates Daily Briefing, Next Best Action, System Health + Health Doctor, Unified Decision Queue,
// Signal-to-Noise classification, Launch Release Coordination, Real Timestamped Activity Mirror,
// Weekly Digest, Workspace Theater replay, and Deterministic What-if Preview into ONE scoped model.
//
// Invariants:
// - Strictly read-only: NEVER mutates domain owners or persists authoritative state.
// - Strict workspaceId / projectId scoping: NEVER infers targets by display name or activeWorkspaces[0].
// - Reuses CAL-01 shared Temporal Kernel & CalendarSnapshot/Conflict projections (no UTC slice truncation).
// - Unknown / missing coverage is NEVER converted into zero or healthy.
// - Snooze & local follow-up notes are strictly session-only presentation metadata bound to canonical IDs + revisions.

import { addCalendarDays, calendarDayInZone, parseStrictUtcMs } from '../calendar/time.ts';
import type {
  CalendarAuditEntry,
  CalendarConflictFinding,
  CalendarReadSnapshot,
} from '../calendar/model.ts';
import {
  buildOperationalAwarenessSummary,
  type OperationalAwarenessSummary,
} from '../calendar/timeline.ts';
import { appendScopeQuery } from '../data/navigation.ts';
import {
  activeContract,
  auditOf,
  defaultWorkspaceSlo,
  expiredWorkspaces,
  findWorkspace,
  resolveWorkspaceSlo,
  ttlDaysRemaining,
  WORKSPACE_DAY_MS,
  type CatalogState,
  type HealthDimensionId,
  type HealthState,
  type Project,
  type Workspace,
  type WorkspaceHealthReport,
} from './catalog.ts';
import { DEFAULT_PRIORITY_WEIGHTS, type HomePriorityWeights } from './home-preferences.ts';
import type { WorkspaceInboxItem } from './inbox.ts';
import { portalHref } from './navigation.ts';

export type AttentionCategory =
  'approval' | 'review' | 'conflict' | 'permission' | 'release' | 'signal' | 'lifecycle';

export type AttentionSeverity = 'critical' | 'warning' | 'info';

export type AttentionProvenance =
  | 'canonical-catalog'
  | 'canonical-calendar'
  | 'canonical-readiness'
  | 'ai-governance-local'
  | 'channels-simulation';

export interface HomeAttentionItem {
  /** Stable canonical deduplication key derived from (sourceOwner, scope, entityId). */
  readonly id: string;
  readonly sourceOwner:
    | 'Workspaces'
    | 'Calendar'
    | 'Readiness'
    | 'Publishing'
    | 'Distribution'
    | 'Channels'
    | 'AI System';
  readonly sourceEntityId: string;
  readonly sourceRevision: number | null;
  readonly workspaceId: string;
  readonly workspaceName: string;
  readonly projectId: string | null;
  readonly projectTitle: string | null;
  readonly category: AttentionCategory;
  readonly severity: AttentionSeverity;
  /** True when human decision/action is genuinely required (signal); false for informational/noise items. */
  readonly isSignal: boolean;
  /** Hard blockers cannot be suppressed by presentation noise filters or snooze at owner handoff. */
  readonly isHardBlocker: boolean;
  readonly title: string;
  readonly detail: string;
  readonly reason: string;
  readonly provenance: AttentionProvenance;
  readonly observedAtIso: string | null;
  readonly ageHours: number | null;
  readonly slaHours: number | null;
  readonly slaBreached: boolean;
  readonly dueDay: string | null;
  readonly actionLabel: string;
  readonly href: string;
  /** Optional promote-signal payload so Review/Focus can invoke the canonical promote dialog. */
  readonly promoteSignalId?: string;
}

export interface HomeSnoozeEntry {
  readonly itemId: string;
  readonly workspaceId: string;
  readonly untilIso?: string;
  readonly revisionAtSnooze?: number;
  readonly createdAtIso: string;
  readonly reason: string;
}

export interface HomeFollowUpNote {
  readonly itemId: string;
  readonly workspaceId: string;
  readonly label: string;
  readonly note: string;
  readonly createdAtIso: string;
}

export interface HomeApprovalInput {
  readonly id: string;
  readonly operationSnapshotId: string;
  readonly workspaceId: string | null;
  readonly status: string;
  readonly requestedAt: string | null;
  readonly summary?: string;
}

export interface HomeApprovalReceiptInput {
  readonly requestId: string;
  readonly workspaceId: string | null;
  readonly reviewedAt: string | null;
  readonly decision?: string;
}

export interface HomeRunInput {
  readonly id: string;
  readonly workspaceId: string;
  readonly status: string;
  readonly startedAt: string | null;
  readonly completedAt: string | null;
}

export interface HomeConnectionInput {
  readonly id: string;
  readonly workspaceIds: readonly string[];
  readonly status: 'connected' | 'disconnected' | 'degraded' | 'unknown' | string;
}

export interface HomeIncidentInput {
  readonly id: string;
  readonly workspaceId: string;
  readonly summary: string;
  readonly severity: 'critical' | 'warning' | 'info';
  readonly openedAtIso?: string | null;
}

export interface HomeReadinessSample {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly projectTitle: string;
  readonly gateState: 'GO' | 'HOLD' | 'NO-GO' | 'AWAITING_AUTH' | 'STALE' | 'EMPTY';
  readonly blockerCount: number;
  readonly summary: string;
}

export interface HomeActivityItem {
  readonly id: string;
  readonly timestampIso: string;
  readonly localDay: string;
  readonly sourceOwner: 'Workspaces' | 'Calendar' | 'AI System' | 'Publishing';
  readonly workspaceId: string | null;
  readonly workspaceName: string | null;
  readonly projectId: string | null;
  readonly kind: 'contract' | 'decision' | 'schedule' | 'delivery';
  readonly evidenceKind: 'actual' | 'user-reported' | 'simulated' | 'unknown';
  readonly title: string;
  readonly detail: string;
  readonly href: string | null;
}

export interface HomeDoctorFinding {
  readonly id: string;
  readonly workspaceId: string;
  readonly workspaceName: string;
  readonly dimension: HealthDimensionId;
  readonly dimensionLabel: string;
  readonly state: HealthState;
  readonly evidence: string;
  readonly recommendation: string;
  readonly href: string;
  readonly workspaceRevision: number;
  readonly isHardBlocker: boolean;
}

export interface HomeSystemHealthSummary {
  readonly overall: HealthState;
  readonly evaluatedWorkspaces: number;
  readonly totalActiveWorkspaces: number;
  readonly workspaces: {
    readonly healthy: number;
    readonly warning: number;
    readonly critical: number;
    readonly unknown: number;
  };
  readonly scopedConnections: {
    readonly connected: number;
    readonly total: number;
    readonly unknown: number;
    readonly outOfScopeCount: number;
    readonly simulatedOnly: true;
  };
  readonly scopedApprovals: {
    readonly pending: number;
    readonly outOfScopeCount: number;
    readonly coverageComplete: false;
  };
  readonly scopedFailedRuns: number;
  readonly scopedIncidents: number;
  readonly suspendedContracts: number;
  readonly unsignedContracts: number;
  readonly expiringSoonCount: number;
  readonly storageState: 'saved' | 'unsaved' | 'issue';
  readonly storageLabel: string;
  readonly doctorFindings: readonly HomeDoctorFinding[];
}

export interface HomePriorityFactors {
  readonly impact: number;
  readonly urgency: number;
  readonly dependency: number;
}

export interface HomeNextBestAction {
  readonly workspace: Workspace;
  readonly attentionId: string | null;
  readonly kind: 'blocker' | 'approval' | 'overdue' | 'signal' | 'draft' | 'create' | 'open';
  readonly severity: AttentionSeverity;
  readonly label: string;
  readonly reason: string;
  readonly href: string;
  readonly projectRef?: { readonly workspaceId: string; readonly projectId: string };
  readonly signal?: WorkspaceInboxItem;
  readonly isHardBlocker: boolean;
  readonly priorityScore: number;
  readonly priorityFactors: HomePriorityFactors;
  readonly priorityEvidence: readonly string[];
}

export interface HomeLaunchSummary {
  readonly awareness: OperationalAwarenessSummary;
  readonly upcomingWindowsCount: number;
  readonly blockedHandoffsCount: number;
  readonly pendingAuthorizationCount: number;
  readonly unresolvedRequestsCount: number;
  readonly readinessEvaluatedProjects: number;
  readonly totalActiveProjects: number;
  readonly readinessSamples: readonly HomeReadinessSample[];
  readonly launchItems: readonly HomeAttentionItem[];
}

export interface HomeWhatIfScenario {
  readonly id: string;
  readonly title: string;
  readonly supported: boolean;
  readonly basis: string;
  readonly summary: string;
  readonly affectedNames: readonly string[];
  readonly assumption: string;
}

export interface HomeWeeklyDigest {
  readonly startDay: string;
  readonly endDay: string;
  readonly displayZone: string;
  readonly movedCount: number;
  readonly verifiedDecisionsCount: number;
  readonly openBlockersCount: number;
  readonly highlights: readonly HomeActivityItem[];
}

export interface HomeCommandCenterInput {
  readonly catalog: CatalogState;
  readonly inbox: readonly WorkspaceInboxItem[];
  readonly recentProjects: readonly { readonly workspace: Workspace; readonly project: Project }[];
  readonly healthReports: ReadonlyMap<string, WorkspaceHealthReport>;
  readonly calendarSnapshot: CalendarReadSnapshot;
  readonly calendarConflicts: readonly CalendarConflictFinding[];
  readonly calendarAuditLog: readonly CalendarAuditEntry[];
  readonly approvals: readonly HomeApprovalInput[];
  readonly approvalReceipts: readonly HomeApprovalReceiptInput[];
  readonly runs: readonly HomeRunInput[];
  readonly connections: readonly HomeConnectionInput[];
  readonly incidents: readonly HomeIncidentInput[];
  readonly readinessSamples: readonly HomeReadinessSample[];
  readonly pendingAutoArchive: readonly Workspace[];
  readonly acknowledgedKeys: readonly string[];
  readonly snoozes: Readonly<Record<string, HomeSnoozeEntry>>;
  readonly persistenceIssue: string;
  readonly hasUnsavedChanges: boolean;
  readonly nowIso: string;
  readonly displayZone: string;
  readonly previousVisitIso: string | null;
  readonly priorityWeights?: HomePriorityWeights;
}

export interface HomeCommandCenterModel {
  readonly asOfIso: string;
  readonly todayLocal: string;
  readonly displayZone: string;
  readonly activeWorkspaces: readonly Workspace[];
  readonly systemHealth: HomeSystemHealthSummary;
  /** Full canonical deduplicated attention items across active workspaces (before ack/snooze filtering). */
  readonly allAttentionItems: readonly HomeAttentionItem[];
  /** Active visible attention items after applying session-only snooze/ack visibility filters. */
  readonly visibleAttentionItems: readonly HomeAttentionItem[];
  /** Snoozed or acknowledged items kept inspectable on demand (never deleted). */
  readonly suppressedAttentionItems: readonly HomeAttentionItem[];
  readonly dailyBriefing: {
    readonly headline: string;
    readonly coverageNote: string;
    readonly hardBlockerCount: number;
    readonly pendingDecisionCount: number;
    readonly upcomingReleaseCount: number;
  };
  readonly nextBestActions: readonly HomeNextBestAction[];
  readonly launch: HomeLaunchSummary;
  readonly activity: readonly HomeActivityItem[];
  readonly sinceAway: {
    readonly available: boolean;
    readonly checkpointIso: string | null;
    readonly items: readonly HomeActivityItem[];
  };
  readonly weeklyDigest: HomeWeeklyDigest;
  readonly personalWins: {
    readonly hasEvidence: boolean;
    readonly decisionsReviewed: number;
    readonly integrityChecks: number;
    readonly scheduleCommits: number;
    readonly reviewStreakDays: number;
  };
  readonly whatIfScenarios: readonly HomeWhatIfScenario[];
}

export const HEALTH_DIMENSION_LABELS: Record<HealthDimensionId, string> = {
  overdue: 'Milestone targets',
  connections: 'Connections',
  runs: 'Agent runs',
  approvals: 'Approval age',
  cost: 'Settled cost',
};

export function repairHrefForHealthDimension(dim: HealthDimensionId, ws: Workspace): string {
  switch (dim) {
    case 'overdue':
      return portalHref(ws, 'agenda');
    case 'connections':
      return appendScopeQuery('/channels/connected-channels', ws);
    case 'runs':
      return appendScopeQuery('/ai-system/runs-observability', ws);
    case 'approvals':
      return appendScopeQuery('/ai-system/governance', ws);
    case 'cost':
      return appendScopeQuery('/ai-system/models', ws);
  }
}

export function computeElapsedHours(
  timestampIso: string | null | undefined,
  nowIso: string,
): number | null {
  if (!timestampIso) return null;
  const thenMs = parseStrictUtcMs(timestampIso);
  const nowMs = parseStrictUtcMs(nowIso);
  if (!Number.isFinite(thenMs) || !Number.isFinite(nowMs) || thenMs > nowMs) return null;
  return (nowMs - thenMs) / 3_600_000;
}

export function isAttentionSnoozed(
  item: HomeAttentionItem,
  snooze: HomeSnoozeEntry | undefined,
  catalog: CatalogState,
  nowIso: string,
): boolean {
  if (!snooze) return false;
  if (snooze.itemId !== item.id || snooze.workspaceId !== item.workspaceId) return false;
  // Revision-bound snooze resurfaces automatically if the source or workspace revision changed
  if (snooze.revisionAtSnooze !== undefined) {
    if (item.sourceRevision !== null) {
      if (item.sourceRevision !== snooze.revisionAtSnooze) return false;
    } else {
      const ws = findWorkspace(catalog, snooze.workspaceId);
      if (!ws || ws.revision !== snooze.revisionAtSnooze) return false;
    }
    if (!snooze.untilIso) return true;
  }
  if (snooze.untilIso) {
    const untilMs = parseStrictUtcMs(snooze.untilIso);
    const nowMs = parseStrictUtcMs(nowIso);
    if (!Number.isFinite(untilMs) || !Number.isFinite(nowMs)) return false;
    return untilMs > nowMs;
  }
  return false;
}

function calendarDaysBetween(earlierDay: string, laterDay: string): number {
  const a = Date.parse(`${earlierDay}T00:00:00Z`);
  const b = Date.parse(`${laterDay}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.max(0, Math.round((b - a) / WORKSPACE_DAY_MS));
}

function severityRank(s: AttentionSeverity): number {
  return s === 'critical' ? 0 : s === 'warning' ? 1 : 2;
}
// ── Smart Priority Engine: transparent, deterministic factor scoring ──
const PRIORITY_FLOOR = 0.05;
const PRIORITY_NEUTRAL = 0.5; // unknown coverage is NEVER converted to zero

const KIND_IMPACT_BASE: Record<HomeNextBestAction['kind'], number> = {
  blocker: 1,
  approval: 0.85,
  overdue: 0.8,
  signal: 0.6,
  draft: 0.45,
  create: 0.3,
  open: 0.3,
};

function clampFactor(value: number): number {
  if (!Number.isFinite(value)) return PRIORITY_NEUTRAL;
  return Math.min(1, Math.max(PRIORITY_FLOOR, value));
}

export function normalizePriorityWeights(
  weights: HomePriorityWeights | undefined,
): HomePriorityWeights {
  const clamp = (n: unknown, fallback: number): number =>
    typeof n === 'number' && Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : fallback;
  const next: HomePriorityWeights = {
    impact: clamp(weights?.impact, DEFAULT_PRIORITY_WEIGHTS.impact),
    urgency: clamp(weights?.urgency, DEFAULT_PRIORITY_WEIGHTS.urgency),
    dependency: clamp(weights?.dependency, DEFAULT_PRIORITY_WEIGHTS.dependency),
  };
  return next.impact + next.urgency + next.dependency === 0 ? DEFAULT_PRIORITY_WEIGHTS : next;
}

/** Weighted geometric mean preserves the multiplicative impact × time × dependency semantics. */
export function combinePriorityScore(
  factors: HomePriorityFactors,
  weights: HomePriorityWeights,
): number {
  const total = weights.impact + weights.urgency + weights.dependency;
  if (total <= 0) return 0;
  const logMean =
    (weights.impact * Math.log(factors.impact) +
      weights.urgency * Math.log(factors.urgency) +
      weights.dependency * Math.log(factors.dependency)) /
    total;
  return Math.round(Math.exp(logMean) * 1000) / 1000;
}

export function priorityImpact(
  severity: AttentionSeverity,
  kind: HomeNextBestAction['kind'],
  isHardBlocker: boolean,
  readinessBlockerCount: number,
): number {
  const severityBase = severity === 'critical' ? 1 : severity === 'warning' ? 0.65 : 0.35;
  return clampFactor(
    0.5 * severityBase +
      0.5 * KIND_IMPACT_BASE[kind] +
      (isHardBlocker ? 0.15 : 0) +
      Math.min(readinessBlockerCount, 4) * 0.05,
  );
}

export function priorityUrgency(
  todayLocal: string,
  dueDay: string | null,
  ageHours: number | null,
  slaHours: number | null,
  ttlDaysLeft: number | null,
  nextMilestoneDays: number | null,
): number {
  const signals: number[] = [];
  if (dueDay) {
    signals.push(dueDay < todayLocal ? 1 : Math.exp(-calendarDaysBetween(todayLocal, dueDay) / 7));
  }
  if (ageHours !== null && slaHours !== null && slaHours > 0) {
    signals.push(clampFactor(ageHours / slaHours));
  }
  if (ttlDaysLeft !== null) signals.push(1 / (1 + Math.max(0, ttlDaysLeft)));
  if (nextMilestoneDays !== null) signals.push(Math.exp(-Math.max(0, nextMilestoneDays) / 7));
  return signals.length === 0 ? PRIORITY_NEUTRAL : clampFactor(Math.max(...signals));
}

export function priorityDependency(
  category: AttentionCategory | null,
  isHardBlocker: boolean,
  blockedHandoffCount: number,
  readiness: HomeReadinessSample | undefined,
): number {
  let base = 0.2; // no known downstream dependency
  if (isHardBlocker) base = 0.9;
  else if (category === 'approval' || category === 'permission' || category === 'conflict')
    base = 0.7;
  else if (category === 'release') base = 0.6;
  if (
    readiness &&
    (readiness.gateState === 'HOLD' ||
      readiness.gateState === 'NO-GO' ||
      readiness.gateState === 'AWAITING_AUTH')
  ) {
    base = Math.max(base, 0.5 + Math.min(readiness.blockerCount, 3) * 0.1);
  }
  return clampFactor(base + Math.min(blockedHandoffCount, 3) * 0.05);
}
export function buildHomeCommandCenterModel(input: HomeCommandCenterInput): HomeCommandCenterModel {
  const activeWorkspaces = input.catalog.workspaces.filter((ws) => !ws.archived);
  const activeWsMap = new Map(activeWorkspaces.map((ws) => [ws.workspaceId, ws]));
  const ackSet = new Set(input.acknowledgedKeys);
  const todayLocal =
    calendarDayInZone(input.nowIso, input.displayZone) ??
    calendarDayInZone(input.nowIso, 'UTC') ??
    '1970-01-01';

  // ── 1. Scoped Connection / Approval / Run / Incident Accounting ──
  const scopedConnections = input.connections.filter((c) =>
    c.workspaceIds.some((id) => activeWsMap.has(id)),
  );
  const outOfScopeConnections = input.connections.length - scopedConnections.length;

  const pendingApprovalsAll = input.approvals.filter((r) => r.status === 'pending');
  const scopedPendingApprovals = pendingApprovalsAll.filter(
    (r) => r.workspaceId !== null && activeWsMap.has(r.workspaceId),
  );
  const outOfScopeApprovals = pendingApprovalsAll.length - scopedPendingApprovals.length;

  const scopedFailedRuns = input.runs.filter(
    (r) => activeWsMap.has(r.workspaceId) && r.status === 'failed',
  );
  const scopedIncidents = input.incidents.filter((inc) => activeWsMap.has(inc.workspaceId));

  // ── 2. Unified System Health + Health Doctor ──
  let healthyWs = 0;
  let warningWs = 0;
  let criticalWs = 0;
  let unknownWs = 0;
  let suspendedContracts = 0;
  let unsignedContracts = 0;
  let expiringSoonCount = 0;
  const doctorFindings: HomeDoctorFinding[] = [];

  for (const ws of activeWorkspaces) {
    const report = input.healthReports.get(ws.workspaceId);
    if (!report || report.state === 'unknown') unknownWs += 1;
    else if (report.state === 'healthy') healthyWs += 1;
    else if (report.state === 'warning') warningWs += 1;
    else criticalWs += 1;

    const contract = activeContract(input.catalog, ws.workspaceId);
    if (contract?.status === 'suspended') suspendedContracts += 1;
    else if (contract?.status === 'active' && !contract.signature) unsignedContracts += 1;

    const daysLeft = ttlDaysRemaining(ws, input.nowIso);
    if (daysLeft !== null && daysLeft <= 3) expiringSoonCount += 1;

    if (report) {
      for (const dim of report.dimensions) {
        if (dim.state === 'healthy' || dim.state === 'unknown') continue;
        if (!dim.recommendation) continue;
        doctorFindings.push({
          id: `health:${ws.workspaceId}:${dim.id}`,
          workspaceId: ws.workspaceId,
          workspaceName: ws.name,
          dimension: dim.id,
          dimensionLabel: HEALTH_DIMENSION_LABELS[dim.id],
          state: dim.state,
          evidence: dim.evidence,
          recommendation: dim.recommendation,
          href: repairHrefForHealthDimension(dim.id, ws),
          workspaceRevision: ws.revision,
          isHardBlocker: dim.state === 'critical',
        });
      }
    }
  }
  doctorFindings.sort((a, b) => (a.state === b.state ? 0 : a.state === 'critical' ? -1 : 1));

  const storageState: 'saved' | 'unsaved' | 'issue' = input.persistenceIssue
    ? 'issue'
    : input.hasUnsavedChanges
      ? 'unsaved'
      : 'saved';
  const storageLabel =
    storageState === 'issue'
      ? input.persistenceIssue
      : storageState === 'unsaved'
        ? 'Unsaved catalog changes in this tab (session modules reset on reload)'
        : 'Catalog saved in this browser · session modules (Calendar/Ideas/Runway) stay in memory';

  const overallHealth: HealthState =
    criticalWs > 0 || storageState === 'issue' || suspendedContracts > 0
      ? 'critical'
      : warningWs > 0 ||
          scopedIncidents.length > 0 ||
          expiringSoonCount > 0 ||
          unsignedContracts > 0 ||
          storageState === 'unsaved'
        ? 'warning'
        : input.healthReports.size === 0 || healthyWs === 0
          ? 'unknown'
          : unknownWs > 0
            ? 'warning'
            : 'healthy';

  const systemHealth: HomeSystemHealthSummary = {
    overall: overallHealth,
    evaluatedWorkspaces: input.healthReports.size,
    totalActiveWorkspaces: activeWorkspaces.length,
    workspaces: {
      healthy: healthyWs,
      warning: warningWs,
      critical: criticalWs,
      unknown: unknownWs,
    },
    scopedConnections: {
      connected: scopedConnections.filter((c) => c.status === 'connected').length,
      total: scopedConnections.length,
      unknown: scopedConnections.filter((c) => c.status === 'unknown').length,
      outOfScopeCount: outOfScopeConnections,
      simulatedOnly: true,
    },
    scopedApprovals: {
      pending: scopedPendingApprovals.length,
      outOfScopeCount: outOfScopeApprovals,
      coverageComplete: false,
    },
    scopedFailedRuns: scopedFailedRuns.length,
    scopedIncidents: scopedIncidents.length,
    suspendedContracts,
    unsignedContracts,
    expiringSoonCount,
    storageState,
    storageLabel,
    doctorFindings,
  };

  // ── 3. Single Canonical Deduplicated Attention Projection ──
  const attentionMap = new Map<string, HomeAttentionItem>();
  const addAttention = (item: HomeAttentionItem) => {
    const existing = attentionMap.get(item.id);
    if (!existing || severityRank(item.severity) < severityRank(existing.severity)) {
      attentionMap.set(item.id, item);
    }
  };

  // 3a) Scoped AI approvals
  for (const req of scopedPendingApprovals) {
    const ws = activeWsMap.get(req.workspaceId!)!;
    const slo = resolveWorkspaceSlo(ws.slo) ?? defaultWorkspaceSlo;
    const ageHours = computeElapsedHours(req.requestedAt, input.nowIso);
    const slaBreached = ageHours !== null && ageHours > slo.approvalMaxHours;
    const severity: AttentionSeverity =
      ageHours !== null && ageHours >= 2 * slo.approvalMaxHours
        ? 'critical'
        : slaBreached
          ? 'warning'
          : 'info';
    addAttention({
      id: `approval:${ws.workspaceId}:${req.id}`,
      sourceOwner: 'AI System',
      sourceEntityId: req.id,
      sourceRevision: null,
      workspaceId: ws.workspaceId,
      workspaceName: ws.name,
      projectId: null,
      projectTitle: null,
      category: 'approval',
      severity,
      isSignal: true,
      isHardBlocker: severity === 'critical',
      title: `Approval ${req.id}`,
      detail: req.summary || `${ws.name} · operation ${req.operationSnapshotId}`,
      reason:
        ageHours !== null
          ? slaBreached
            ? `Exceeds workspace approval SLA (${slo.approvalMaxHours}h)`
            : 'Pending human approval before AI execution'
          : 'Pending human approval (request timestamp unknown)',
      provenance: 'ai-governance-local',
      observedAtIso: req.requestedAt,
      ageHours,
      slaHours: slo.approvalMaxHours,
      slaBreached,
      dueDay: null,
      actionLabel: 'Review in Governance',
      href: appendScopeQuery('/ai-system/governance', ws),
    });
  }

  // 3b) Workspace Contracts (suspended / unsigned) & Disposable TTL expiry
  for (const ws of activeWorkspaces) {
    const contract = activeContract(input.catalog, ws.workspaceId);
    if (contract?.status === 'suspended') {
      addAttention({
        id: `contract:${ws.workspaceId}:suspended`,
        sourceOwner: 'Workspaces',
        sourceEntityId: contract.contractId,
        sourceRevision: ws.revision,
        workspaceId: ws.workspaceId,
        workspaceName: ws.name,
        projectId: null,
        projectTitle: null,
        category: 'permission',
        severity: 'critical',
        isSignal: true,
        isHardBlocker: true,
        title: `${ws.name} · Contract suspended`,
        detail: `${contract.contractId} blocks project edits until reactivated.`,
        reason: 'Suspended workspace contract enforces read-only lifecycle guard',
        provenance: 'canonical-catalog',
        observedAtIso: null,
        ageHours: null,
        slaHours: null,
        slaBreached: false,
        dueDay: null,
        actionLabel: 'Review contract',
        href: portalHref(ws),
      });
    } else if (contract?.status === 'active' && !contract.signature) {
      addAttention({
        id: `contract:${ws.workspaceId}:unsigned`,
        sourceOwner: 'Workspaces',
        sourceEntityId: contract.contractId,
        sourceRevision: ws.revision,
        workspaceId: ws.workspaceId,
        workspaceName: ws.name,
        projectId: null,
        projectTitle: null,
        category: 'permission',
        severity: 'warning',
        isSignal: true,
        isHardBlocker: false,
        title: `${ws.name} · Contract unsigned`,
        detail: `${contract.contractId} has not been locally self-signed yet.`,
        reason: 'Unsigned active contract lacks local integrity signature',
        provenance: 'canonical-catalog',
        observedAtIso: null,
        ageHours: null,
        slaHours: null,
        slaBreached: false,
        dueDay: null,
        actionLabel: 'Sign contract',
        href: portalHref(ws),
      });
    }

    const daysLeft = ttlDaysRemaining(ws, input.nowIso);
    if (daysLeft !== null && daysLeft <= 3) {
      addAttention({
        id: `ttl:${ws.workspaceId}`,
        sourceOwner: 'Workspaces',
        sourceEntityId: ws.workspaceId,
        sourceRevision: ws.revision,
        workspaceId: ws.workspaceId,
        workspaceName: ws.name,
        projectId: null,
        projectTitle: null,
        category: 'lifecycle',
        severity: daysLeft === 0 ? 'critical' : 'warning',
        isSignal: true,
        isHardBlocker: daysLeft === 0,
        title: `${ws.name} · Disposable TTL`,
        detail:
          daysLeft === 0
            ? 'Inactivity TTL reached — workspace is eligible for auto-archive.'
            : `Expires in ${daysLeft} day(s) of inactivity.`,
        reason: 'Disposable sandbox nearing inactivity auto-archive threshold',
        provenance: 'canonical-catalog',
        observedAtIso: ws.lastActivityAt ?? ws.createdAt ?? null,
        ageHours: computeElapsedHours(ws.lastActivityAt ?? ws.createdAt, input.nowIso),
        slaHours: null,
        slaBreached: daysLeft === 0,
        dueDay: addCalendarDays(todayLocal, daysLeft),
        actionLabel: 'Inspect lifecycle',
        href: portalHref(ws),
      });
    }
  }

  // 3c) CAL-01 Canonical Calendar Projections (overdue milestones, unresolved requests, blocked handoffs, conflicts)
  const awareness = buildOperationalAwarenessSummary({
    events: input.calendarSnapshot.events,
    conflicts: input.calendarConflicts,
    nowIso: input.nowIso,
  });

  // Track which workspaces have canonical overdue items so we don't duplicate with Health Doctor 'overdue' dimension
  const workspacesWithCanonicalOverdue = new Set<string>();

  for (const event of input.calendarSnapshot.events) {
    const ws = activeWsMap.get(event.scope.workspaceId);
    if (!ws) continue;

    // Overdue date-only project milestones (using timezone-aware todayLocal, NOT UTC slice)
    if (event.kind === 'project-milestone' && event.displayDay && event.displayDay < todayLocal) {
      workspacesWithCanonicalOverdue.add(ws.workspaceId);
      const slo = resolveWorkspaceSlo(ws.slo) ?? defaultWorkspaceSlo;
      const daysLate = calendarDaysBetween(event.displayDay, todayLocal);
      const isCrit = daysLate >= slo.overdueCriticalDays;
      addAttention({
        id: `milestone:${ws.workspaceId}:${event.scope.projectId ?? 'none'}:${event.source.entityId}`,
        sourceOwner: 'Workspaces',
        sourceEntityId: event.source.entityId,
        sourceRevision: null,
        workspaceId: ws.workspaceId,
        workspaceName: ws.name,
        projectId: event.scope.projectId,
        projectTitle: event.scope.projectTitle,
        category: 'review',
        severity: isCrit ? 'critical' : 'warning',
        isSignal: true,
        isHardBlocker: isCrit,
        title: `${event.scope.projectTitle ?? event.title} · Overdue ${event.milestoneKind}`,
        detail: `${ws.name} · due ${event.displayDay} (${daysLate} day(s) overdue)`,
        reason: isCrit
          ? `Overdue beyond workspace critical threshold (${slo.overdueCriticalDays}d)`
          : 'Planned project milestone date has passed',
        provenance: 'canonical-calendar',
        observedAtIso: null,
        ageHours: daysLate * 24,
        slaHours: slo.overdueCriticalDays * 24,
        slaBreached: isCrit,
        dueDay: event.displayDay,
        actionLabel: 'Open project',
        href: event.source.deepLink,
      });
    }

    // Unresolved Distribution requests awaiting explicit scheduling window
    if (event.kind === 'distribution-request' && event.proposalState === 'unresolved-request') {
      const reqId = event.calendarRequestRef ?? event.intentId ?? event.source.entityId;
      addAttention({
        id: `dist-req:${ws.workspaceId}:${reqId}`,
        sourceOwner: 'Distribution',
        sourceEntityId: reqId,
        sourceRevision: null,
        workspaceId: ws.workspaceId,
        workspaceName: ws.name,
        projectId: event.scope.projectId,
        projectTitle: event.scope.projectTitle,
        category: 'release',
        severity: 'warning',
        isSignal: true,
        isHardBlocker: false,
        title: `Unscheduled distribution request · ${event.title}`,
        detail: `${ws.name} · Wave ${event.waveRef ?? 'unassigned'} requires explicit Calendar window proposal`,
        reason: 'Distribution intent has no confirmed scheduling window yet',
        provenance: 'canonical-calendar',
        observedAtIso: null,
        ageHours: null,
        slaHours: null,
        slaBreached: false,
        dueDay: event.displayDay,
        actionLabel: 'Schedule in Calendar',
        href: portalHref(ws, 'agenda'),
      });
    }

    // Publishing release handoff blockers / pending authorization / stale revision
    if (event.kind === 'publishing-release') {
      const hasBlocking = event.issues.some((issue) => issue.severity === 'blocking');
      const authState = event.authorizationState.toLowerCase();
      const needsAuth =
        authState.includes('missing') ||
        authState.includes('revoked') ||
        authState.includes('stale') ||
        authState.includes('pending') ||
        authState.includes('unapproved');
      if (hasBlocking || needsAuth || event.staleOrMissingSource) {
        addAttention({
          id: `release:${ws.workspaceId}:${event.releaseId}`,
          sourceOwner: 'Publishing',
          sourceEntityId: event.releaseId,
          sourceRevision: null,
          workspaceId: ws.workspaceId,
          workspaceName: ws.name,
          projectId: event.scope.projectId,
          projectTitle: event.scope.projectTitle,
          category: 'release',
          severity: hasBlocking ? 'critical' : 'warning',
          isSignal: true,
          isHardBlocker: hasBlocking,
          title: `Release ${event.releaseId} · ${event.title}`,
          detail:
            event.issues[0]?.summary ??
            `Authorization status: ${event.authorizationState} · ${event.statusLabel}`,
          reason: hasBlocking
            ? 'Blocked at canonical Publishing/Calendar preflight gate'
            : 'Requires fresh human release authorization before handoff',
          provenance: 'canonical-calendar',
          observedAtIso: event.actualEvidence.actualTimestampIso ?? null,
          ageHours: null,
          slaHours: null,
          slaBreached: false,
          dueDay: event.displayDay,
          actionLabel: 'Open Publishing',
          href: event.source.deepLink,
        });
      }
    }
  }

  // 3d) Canonical Calendar hard/soft conflicts
  const eventWorkspaceById = new Map<string, string>();
  for (const ev of input.calendarSnapshot.events) {
    eventWorkspaceById.set(ev.id, ev.scope.workspaceId);
    eventWorkspaceById.set(ev.source.entityId, ev.scope.workspaceId);
    if (ev.kind === 'calendar-window') eventWorkspaceById.set(ev.windowId, ev.scope.workspaceId);
  }
  for (const conflict of input.calendarConflicts) {
    const resolvedWsId = conflict.ownEventRefs
      .map((ref) => eventWorkspaceById.get(ref))
      .find((id): id is string => Boolean(id && activeWsMap.has(id)));
    if (!resolvedWsId) continue;
    const ws = activeWsMap.get(resolvedWsId)!;
    const isHard = conflict.severity === 'hard-block';
    addAttention({
      id: `cal-conflict:${conflict.id}`,
      sourceOwner: 'Calendar',
      sourceEntityId: conflict.id,
      sourceRevision: null,
      workspaceId: ws.workspaceId,
      workspaceName: ws.name,
      projectId: null,
      projectTitle: null,
      category: 'conflict',
      severity: isHard ? 'critical' : 'warning',
      isSignal: true,
      isHardBlocker: isHard,
      title: `${ws.name} · Schedule ${isHard ? 'hard' : 'advisory'} conflict`,
      detail: conflict.summary,
      reason: `Calendar conflict (${conflict.kind}) evaluated across full workspace scope`,
      provenance: 'canonical-calendar',
      observedAtIso: null,
      ageHours: null,
      slaHours: null,
      slaBreached: false,
      dueDay: null,
      actionLabel: 'Resolve in Calendar',
      href: portalHref(ws, 'agenda'),
    });
  }

  // 3e) Live Scoped Readiness blockers (only from visited/retained projects — honest coverage)
  for (const sample of input.readinessSamples) {
    const ws = activeWsMap.get(sample.workspaceId);
    if (!ws) continue;
    if (
      sample.gateState === 'NO-GO' ||
      sample.gateState === 'HOLD' ||
      sample.gateState === 'STALE' ||
      sample.gateState === 'AWAITING_AUTH'
    ) {
      const isCrit = sample.gateState === 'NO-GO' || sample.gateState === 'STALE';
      addAttention({
        id: `readiness:${ws.workspaceId}:${sample.projectId}`,
        sourceOwner: 'Readiness',
        sourceEntityId: sample.projectId,
        sourceRevision: null,
        workspaceId: ws.workspaceId,
        workspaceName: ws.name,
        projectId: sample.projectId,
        projectTitle: sample.projectTitle,
        category: 'release',
        severity: isCrit ? 'critical' : 'warning',
        isSignal: true,
        isHardBlocker: isCrit,
        title: `${sample.projectTitle} · Readiness ${sample.gateState}`,
        detail: sample.summary,
        reason: 'Production Readiness gate requires review or fresh producer sign-off',
        provenance: 'canonical-readiness',
        observedAtIso: null,
        ageHours: null,
        slaHours: null,
        slaBreached: false,
        dueDay: null,
        actionLabel: 'Open Readiness',
        href: appendScopeQuery('/pre-production/production-plan/readiness', {
          workspaceId: ws.workspaceId,
          projectId: sample.projectId,
        }),
      });
    }
  }

  // 3f) Scoped Channel incidents (clearly tagged as simulated)
  for (const inc of scopedIncidents) {
    const ws = activeWsMap.get(inc.workspaceId)!;
    addAttention({
      id: `incident:${ws.workspaceId}:${inc.id}`,
      sourceOwner: 'Channels',
      sourceEntityId: inc.id,
      sourceRevision: null,
      workspaceId: ws.workspaceId,
      workspaceName: ws.name,
      projectId: null,
      projectTitle: null,
      category: 'conflict',
      severity: inc.severity,
      isSignal: true,
      isHardBlocker: inc.severity === 'critical',
      title: `${ws.name} · Channel incident (simulated)`,
      detail: inc.summary,
      reason: 'Open local channel simulation incident affecting publishing readiness',
      provenance: 'channels-simulation',
      observedAtIso: inc.openedAtIso ?? null,
      ageHours: computeElapsedHours(inc.openedAtIso, input.nowIso),
      slaHours: null,
      slaBreached: false,
      dueDay: null,
      actionLabel: 'Inspect Channels',
      href: appendScopeQuery('/channels/operations', ws),
    });
  }

  // 3g) Saved News Inbox Signals awaiting one-time promotion
  for (const entry of input.inbox) {
    if (entry.status !== 'saved') continue;
    const ws = activeWsMap.get(entry.workspaceId);
    if (!ws) continue;
    addAttention({
      id: `signal:${ws.workspaceId}:${entry.signalId}`,
      sourceOwner: 'Workspaces',
      sourceEntityId: entry.signalId,
      sourceRevision: entry.revision,
      workspaceId: ws.workspaceId,
      workspaceName: ws.name,
      projectId: null,
      projectTitle: null,
      category: 'signal',
      severity: 'info',
      isSignal: true,
      isHardBlocker: false,
      title: entry.title,
      detail: `${ws.name} · ${entry.signalId} · r${entry.revision} (no project ID yet)`,
      reason: 'Saved signal staged in pre-project inbox awaiting explicit promotion',
      provenance: 'canonical-catalog',
      observedAtIso: null,
      ageHours: null,
      slaHours: null,
      slaBreached: false,
      dueDay: null,
      actionLabel: 'Promote to Draft',
      href: portalHref(ws),
      promoteSignalId: entry.signalId,
    });
  }

  // 3h) Remaining Health Doctor findings (deduplicated against overdue milestones & approvals already surfaced)
  for (const finding of doctorFindings) {
    if (
      finding.dimension === 'overdue' &&
      workspacesWithCanonicalOverdue.has(finding.workspaceId)
    ) {
      continue;
    }
    if (
      finding.dimension === 'approvals' &&
      scopedPendingApprovals.some((a) => a.workspaceId === finding.workspaceId)
    ) {
      continue;
    }
    addAttention({
      id: finding.id,
      sourceOwner: 'Workspaces',
      sourceEntityId: `${finding.workspaceId}:${finding.dimension}`,
      sourceRevision: finding.workspaceRevision,
      workspaceId: finding.workspaceId,
      workspaceName: finding.workspaceName,
      projectId: null,
      projectTitle: null,
      category: 'conflict',
      severity: finding.state === 'critical' ? 'critical' : 'warning',
      isSignal: true,
      isHardBlocker: finding.state === 'critical',
      title: `${finding.workspaceName} · ${finding.dimensionLabel}`,
      detail: `${finding.evidence} ${finding.recommendation}`,
      reason: 'Derived from canonical evaluateWorkspaceHealth diagnostic',
      provenance: 'canonical-catalog',
      observedAtIso: null,
      ageHours: null,
      slaHours: null,
      slaBreached: false,
      dueDay: null,
      actionLabel: 'Inspect owner',
      href: finding.href,
    });
  }
  // 3i) Low-priority informational noise: auto-archived TTL notices (can be hidden by user noise filter)
  for (const ws of input.pendingAutoArchive) {
    addAttention({
      id: `autoarchive:${ws.workspaceId}:r${ws.revision}`,
      sourceOwner: 'Workspaces',
      sourceEntityId: ws.workspaceId,
      sourceRevision: ws.revision,
      workspaceId: ws.workspaceId,
      workspaceName: ws.name,
      projectId: null,
      projectTitle: null,
      category: 'lifecycle',
      severity: 'info',
      isSignal: false,
      isHardBlocker: false,
      title: `Auto-archived "${ws.name}"`,
      detail: 'Inactivity TTL archive — undo remains available in the banner.',
      reason: 'Informational lifecycle notice',
      provenance: 'canonical-catalog',
      observedAtIso: ws.lastActivityAt ?? null,
      ageHours: computeElapsedHours(ws.lastActivityAt, input.nowIso),
      slaHours: null,
      slaBreached: false,
      dueDay: null,
      actionLabel: 'Open Archive',
      href: portalHref(undefined, 'archive'),
    });
  }

  const allAttentionItems = [...attentionMap.values()].sort((a, b) => {
    if (a.isHardBlocker !== b.isHardBlocker) return a.isHardBlocker ? -1 : 1;
    if (severityRank(a.severity) !== severityRank(b.severity)) {
      return severityRank(a.severity) - severityRank(b.severity);
    }
    return (b.ageHours ?? -1) - (a.ageHours ?? -1);
  });

  const visibleAttentionItems: HomeAttentionItem[] = [];
  const suppressedAttentionItems: HomeAttentionItem[] = [];
  for (const item of allAttentionItems) {
    const snoozed = isAttentionSnoozed(item, input.snoozes[item.id], input.catalog, input.nowIso);
    const acked = ackSet.has(item.id);
    if (acked || snoozed) suppressedAttentionItems.push(item);
    else visibleAttentionItems.push(item);
  }

  // ── 4. Deterministic Daily Briefing (derived from the SAME projection) ──
  const hardBlockerCount = visibleAttentionItems.filter((i) => i.isHardBlocker).length;
  const pendingDecisionCount = visibleAttentionItems.filter((i) => i.isSignal).length;
  const upcomingReleaseCount = awareness.upcomingWindows.length;
  const briefingParts: string[] = [];
  if (hardBlockerCount > 0) briefingParts.push(`${hardBlockerCount} blocking issue(s)`);
  if (scopedPendingApprovals.length > 0) {
    briefingParts.push(`${scopedPendingApprovals.length} approval(s) awaiting review`);
  }
  if (upcomingReleaseCount > 0) {
    briefingParts.push(`${upcomingReleaseCount} upcoming Calendar window(s)`);
  }
  if (input.recentProjects.length > 0) {
    briefingParts.push(`${input.recentProjects.length} recent project(s) to resume`);
  }
  const headline =
    activeWorkspaces.length === 0
      ? 'No active workspaces yet — create a workspace or start from a verified template.'
      : briefingParts.length > 0
        ? briefingParts.join(' · ')
        : input.healthReports.size > 0
          ? 'No active blockers or pending approvals in evaluated workspaces.'
          : 'Workspaces ready — health evidence is incomplete (unknown dimensions remain unverified).';

  const coverageNote = `Evaluated ${input.healthReports.size}/${activeWorkspaces.length} active workspace(s) · Calendar horizon ${todayLocal} (${input.displayZone})${
    outOfScopeConnections > 0 || outOfScopeApprovals > 0
      ? ` · ${outOfScopeConnections + outOfScopeApprovals} out-of-scope demo item(s) excluded`
      : ''
  }.`;

  // ── 5. Smart Priority Engine — best action per workspace, ranked impact × time × deps ──
  const priorityWeights = normalizePriorityWeights(input.priorityWeights);
  const nextBestActions: HomeNextBestAction[] = [];

  const blockedHandoffsByWs = new Map<string, number>();
  for (const event of awareness.blockedHandoffs) {
    const id = event.scope.workspaceId;
    blockedHandoffsByWs.set(id, (blockedHandoffsByWs.get(id) ?? 0) + 1);
  }

  // Hard blockers stay pinned above everything: slider weights must never suppress them.
  const comparePriority = (a: HomeNextBestAction, b: HomeNextBestAction): number => {
    if (a.isHardBlocker !== b.isHardBlocker) return a.isHardBlocker ? -1 : 1;
    if (a.priorityScore !== b.priorityScore) return b.priorityScore - a.priorityScore;
    if (severityRank(a.severity) !== severityRank(b.severity)) {
      return severityRank(a.severity) - severityRank(b.severity);
    }
    return a.workspace.workspaceId.localeCompare(b.workspace.workspaceId);
  };

  type ActionSeed = Omit<
    HomeNextBestAction,
    'isHardBlocker' | 'priorityScore' | 'priorityFactors' | 'priorityEvidence'
  >;

  for (const ws of activeWorkspaces) {
    const wsProjects = input.catalog.projects.filter(
      (p) => p.workspaceId === ws.workspaceId && !p.archived,
    );
    const ttlDaysLeft = ttlDaysRemaining(ws, input.nowIso);
    const upcomingDays = wsProjects
      .flatMap((p) => p.milestones.map((m) => m.date))
      .filter((day) => day >= todayLocal)
      .map((day) => calendarDaysBetween(todayLocal, day));
    const nextMilestoneDays = upcomingDays.length > 0 ? Math.min(...upcomingDays) : null;
    const blockedHandoffCount = blockedHandoffsByWs.get(ws.workspaceId) ?? 0;

    const scoreCandidate = (
      seed: ActionSeed,
      attention: HomeAttentionItem | null,
    ): HomeNextBestAction => {
      const ref = seed.projectRef;
      const readiness = ref
        ? input.readinessSamples.find(
            (s) => s.workspaceId === ref.workspaceId && s.projectId === ref.projectId,
          )
        : undefined;
      const isHardBlocker = attention?.isHardBlocker ?? false;
      const factors: HomePriorityFactors = {
        impact: priorityImpact(
          seed.severity,
          seed.kind,
          isHardBlocker,
          readiness?.blockerCount ?? 0,
        ),
        urgency: priorityUrgency(
          todayLocal,
          attention?.dueDay ?? null,
          attention?.ageHours ?? null,
          attention?.slaHours ?? null,
          ttlDaysLeft,
          nextMilestoneDays,
        ),
        dependency: priorityDependency(
          attention?.category ?? null,
          isHardBlocker,
          blockedHandoffCount,
          readiness,
        ),
      };
      const evidence: string[] = [isHardBlocker ? 'hard blocker' : `kind: ${seed.kind}`];
      if (attention?.dueDay) evidence.push(`due ${attention.dueDay}`);
      else if (attention && attention.slaHours !== null && attention.ageHours !== null) {
        evidence.push(`age ${Math.round(attention.ageHours)}h / SLA ${attention.slaHours}h`);
      } else if (nextMilestoneDays !== null) {
        evidence.push(`next milestone in ${nextMilestoneDays}d`);
      } else evidence.push('time unknown (neutral)');
      if (ttlDaysLeft !== null && ttlDaysLeft <= 3) evidence.push(`TTL ${ttlDaysLeft}d`);
      if (blockedHandoffCount > 0) evidence.push(`${blockedHandoffCount} blocked handoff(s)`);
      if (
        readiness &&
        readiness.gateState !== 'GO' &&
        readiness.gateState !== 'EMPTY' &&
        readiness.gateState !== 'STALE'
      ) {
        evidence.push(`gate ${readiness.gateState} · ${readiness.blockerCount} blocker(s)`);
      }
      return {
        ...seed,
        isHardBlocker,
        priorityFactors: factors,
        priorityScore: combinePriorityScore(factors, priorityWeights),
        priorityEvidence: evidence,
      };
    };

    const candidates: HomeNextBestAction[] = [];
    for (const wsAttention of visibleAttentionItems.filter(
      (i) => i.workspaceId === ws.workspaceId && i.isSignal,
    )) {
      const signalMatch = wsAttention.promoteSignalId
        ? input.inbox.find(
            (x) => x.workspaceId === ws.workspaceId && x.signalId === wsAttention.promoteSignalId,
          )
        : undefined;
      candidates.push(
        scoreCandidate(
          {
            workspace: ws,
            attentionId: wsAttention.id,
            kind: wsAttention.isHardBlocker
              ? 'blocker'
              : wsAttention.category === 'approval'
                ? 'approval'
                : wsAttention.category === 'signal'
                  ? 'signal'
                  : 'overdue',
            severity: wsAttention.severity,
            label: wsAttention.title,
            reason: wsAttention.reason,
            href: wsAttention.href,
            ...(wsAttention.projectId
              ? { projectRef: { workspaceId: ws.workspaceId, projectId: wsAttention.projectId } }
              : {}),
            ...(signalMatch ? { signal: signalMatch } : {}),
          },
          wsAttention,
        ),
      );
    }
    if (candidates.length === 0) {
      const draft = wsProjects.find((p) => p.status === 'Draft');
      if (draft) {
        candidates.push(
          scoreCandidate(
            {
              workspace: ws,
              attentionId: null,
              kind: 'draft',
              severity: 'info',
              label: `Continue draft "${draft.title}"`,
              reason: 'Active Draft project ready for editing',
              href: portalHref(draft),
              projectRef: { workspaceId: draft.workspaceId, projectId: draft.projectId },
            },
            null,
          ),
        );
      } else if (wsProjects.length === 0) {
        candidates.push(
          scoreCandidate(
            {
              workspace: ws,
              attentionId: null,
              kind: 'create',
              severity: 'info',
              label: 'Create first project in this workspace',
              reason: 'Workspace has no active projects yet',
              href: portalHref(ws),
            },
            null,
          ),
        );
      } else {
        candidates.push(
          scoreCandidate(
            {
              workspace: ws,
              attentionId: null,
              kind: 'open',
              severity: 'info',
              label: `Resume ${ws.name}`,
              reason: `${wsProjects.length} active project(s) in workspace`,
              href: portalHref(ws),
            },
            null,
          ),
        );
      }
    }
    candidates.sort(comparePriority);
    nextBestActions.push(candidates[0]);
  }
  nextBestActions.sort(comparePriority);

  // ── 6. Launch Coordination Summary ──
  const launchItems = visibleAttentionItems.filter(
    (i) =>
      i.category === 'release' || i.sourceOwner === 'Calendar' || i.sourceOwner === 'Readiness',
  );
  const totalActiveProjects = input.catalog.projects.filter(
    (p) => !p.archived && activeWsMap.has(p.workspaceId),
  ).length;

  const launch: HomeLaunchSummary = {
    awareness,
    upcomingWindowsCount: awareness.upcomingWindows.length,
    blockedHandoffsCount: awareness.blockedHandoffs.length,
    pendingAuthorizationCount: awareness.pendingAuthorizations.length,
    unresolvedRequestsCount: awareness.unresolvedRequests.length,
    readinessEvaluatedProjects: input.readinessSamples.filter((s) => activeWsMap.has(s.workspaceId))
      .length,
    totalActiveProjects,
    readinessSamples: input.readinessSamples.filter((s) => activeWsMap.has(s.workspaceId)),
    launchItems,
  };

  // ── 7. Real Timestamped Activity Mirror + Since Away + Weekly Digest ──
  const activityMap = new Map<string, HomeActivityItem>();
  const addActivity = (item: HomeActivityItem) => {
    if (!Number.isFinite(parseStrictUtcMs(item.timestampIso))) return;
    if (!activityMap.has(item.id)) activityMap.set(item.id, item);
  };

  for (const entry of auditOf(input.catalog)) {
    const ws = findWorkspace(input.catalog, entry.workspaceId);
    const localDay = calendarDayInZone(entry.at, input.displayZone) ?? todayLocal;
    addActivity({
      id: `audit:${entry.id}`,
      timestampIso: entry.at,
      localDay,
      sourceOwner: 'Workspaces',
      workspaceId: entry.workspaceId,
      workspaceName: ws?.name ?? entry.workspaceId,
      projectId: null,
      kind: 'contract',
      evidenceKind: 'actual',
      title: `Contract ${entry.action}`,
      detail: `${ws?.name ?? entry.workspaceId} · ${entry.detail}`,
      href: ws && !ws.archived ? portalHref(ws) : null,
    });
  }

  for (const receipt of input.approvalReceipts) {
    if (!receipt.reviewedAt) continue;
    const ws = receipt.workspaceId ? findWorkspace(input.catalog, receipt.workspaceId) : undefined;
    if (receipt.workspaceId && !activeWsMap.has(receipt.workspaceId)) continue;
    const localDay = calendarDayInZone(receipt.reviewedAt, input.displayZone) ?? todayLocal;
    addActivity({
      id: `approval-rcpt:${receipt.requestId}:${receipt.reviewedAt}`,
      timestampIso: receipt.reviewedAt,
      localDay,
      sourceOwner: 'AI System',
      workspaceId: ws?.workspaceId ?? null,
      workspaceName: ws?.name ?? null,
      projectId: null,
      kind: 'decision',
      evidenceKind: 'actual',
      title: `Approval reviewed · ${receipt.requestId}`,
      detail: `${ws?.name ?? 'Scoped governance'} · ${receipt.decision ?? 'recorded'}`,
      href: ws ? appendScopeQuery('/ai-system/governance', ws) : '/ai-system/governance',
    });
  }

  for (const entry of input.calendarAuditLog) {
    const ws = activeWsMap.get(entry.workspaceId);
    if (!ws) continue;
    const localDay = calendarDayInZone(entry.occurredAtUtcIso, input.displayZone) ?? todayLocal;
    addActivity({
      id: `cal-audit:${entry.id}`,
      timestampIso: entry.occurredAtUtcIso,
      localDay,
      sourceOwner: 'Calendar',
      workspaceId: ws.workspaceId,
      workspaceName: ws.name,
      projectId: entry.projectId,
      kind: 'schedule',
      evidenceKind: 'actual',
      title: `Calendar ${entry.operation}`,
      detail: `${ws.name} · ${entry.summary}`,
      href: portalHref(ws, 'agenda'),
    });
  }

  for (const event of input.calendarSnapshot.events) {
    if (event.kind !== 'publishing-release') continue;
    const ws = activeWsMap.get(event.scope.workspaceId);
    if (!ws || !event.actualEvidence.actualTimestampIso) continue;
    const localDay =
      calendarDayInZone(event.actualEvidence.actualTimestampIso, input.displayZone) ?? todayLocal;
    const evKind =
      event.actualEvidence.state === 'simulated'
        ? 'simulated'
        : event.actualEvidence.state === 'user-reported'
          ? 'user-reported'
          : event.actualEvidence.state === 'observed-runway'
            ? 'actual'
            : 'unknown';
    addActivity({
      id: `pub-ev:${event.releaseId}:${event.actualEvidence.actualTimestampIso}`,
      timestampIso: event.actualEvidence.actualTimestampIso,
      localDay,
      sourceOwner: 'Publishing',
      workspaceId: ws.workspaceId,
      workspaceName: ws.name,
      projectId: event.scope.projectId,
      kind: 'delivery',
      evidenceKind: evKind,
      title: `${event.title} (${evKind})`,
      detail: `${ws.name} · ${event.statusLabel}`,
      href: event.source.deepLink,
    });
  }

  const activity = [...activityMap.values()].sort((a, b) =>
    b.timestampIso.localeCompare(a.timestampIso),
  );

  const prevMs = input.previousVisitIso ? parseStrictUtcMs(input.previousVisitIso) : Number.NaN;
  const sinceAwayItems = Number.isFinite(prevMs)
    ? activity.filter((ev) => parseStrictUtcMs(ev.timestampIso) > prevMs)
    : [];

  const weekStartDay = addCalendarDays(todayLocal, -6) ?? todayLocal;
  const weekEvents = activity.filter(
    (ev) => ev.localDay >= weekStartDay && ev.localDay <= todayLocal,
  );
  const weeklyDigest: HomeWeeklyDigest = {
    startDay: weekStartDay,
    endDay: todayLocal,
    displayZone: input.displayZone,
    movedCount: weekEvents.length,
    verifiedDecisionsCount: weekEvents.filter(
      (e) => e.kind === 'decision' && e.evidenceKind === 'actual',
    ).length,
    openBlockersCount: hardBlockerCount,
    highlights: weekEvents.slice(0, 8),
  };

  // Personal Wins (strictly non-simulated timestamped evidence; hidden if 0)
  const decisionDays = new Set(
    activity
      .filter((e) => e.kind === 'decision' && e.evidenceKind === 'actual')
      .map((e) => e.localDay),
  );
  let reviewStreakDays = 0;
  let cursorDay: string | null = todayLocal;
  while (cursorDay && decisionDays.has(cursorDay)) {
    reviewStreakDays += 1;
    cursorDay = addCalendarDays(cursorDay, -1);
  }
  const decisionsReviewed = activity.filter(
    (e) => e.kind === 'decision' && e.evidenceKind === 'actual',
  ).length;
  const integrityChecks = auditOf(input.catalog).filter(
    (a) => a.action === 'verified' || a.action === 'signed',
  ).length;
  const scheduleCommits = activity.filter((e) => e.kind === 'schedule').length;
  const personalWins = {
    hasEvidence: decisionsReviewed + integrityChecks + scheduleCommits > 0,
    decisionsReviewed,
    integrityChecks,
    scheduleCommits,
    reviewStreakDays,
  };

  // ── 8. Deterministic Non-Mutating What-if Scenarios (known rules only) ──
  const whatIfScenarios: HomeWhatIfScenario[] = [];
  const nearCapWorkspaces: string[] = [];
  for (const ws of activeWorkspaces) {
    const c = activeContract(input.catalog, ws.workspaceId);
    if (!c) continue;
    const total = input.catalog.projects.filter(
      (p) => p.workspaceId === ws.workspaceId && !p.archived,
    ).length;
    const active = input.catalog.projects.filter(
      (p) => p.workspaceId === ws.workspaceId && !p.archived && p.status === 'Active',
    ).length;
    if (total + 1 > c.resources.maxProjects || active + 1 > c.resources.maxActiveProjects) {
      nearCapWorkspaces.push(
        `${ws.name} (${total}/${c.resources.maxProjects} total, ${active}/${c.resources.maxActiveProjects} active)`,
      );
    }
  }
  whatIfScenarios.push({
    id: 'whatif:contract-capacity',
    title: 'Adding +1 Active project across governed workspaces',
    supported: true,
    basis: 'Canonical activeContract().resources limits',
    summary:
      nearCapWorkspaces.length > 0
        ? `${nearCapWorkspaces.length} workspace(s) would hit contract project capacity.`
        : 'All governed workspaces have headroom for at least 1 additional project.',
    affectedNames: nearCapWorkspaces,
    assumption:
      'Evaluated strictly against current declared contract limits without mutating state.',
  });

  const projected7d = new Date(parseStrictUtcMs(input.nowIso) + 7 * WORKSPACE_DAY_MS).toISOString();
  const wouldExpire7d = Number.isFinite(parseStrictUtcMs(input.nowIso))
    ? expiredWorkspaces(input.catalog, projected7d).map((w) => w.name)
    : [];
  whatIfScenarios.push({
    id: 'whatif:ttl-7d',
    title: '7 days of zero activity on disposable workspaces',
    supported: true,
    basis: 'Canonical expiredWorkspaces() TTL policy',
    summary:
      wouldExpire7d.length > 0
        ? `${wouldExpire7d.length} disposable workspace(s) would auto-archive.`
        : 'No disposable workspace would auto-archive in the next 7 days.',
    affectedNames: wouldExpire7d,
    assumption: 'Assumes no touchWorkspace activity within the 7-day horizon.',
  });

  whatIfScenarios.push({
    id: 'whatif:revenue-audience',
    title: 'Audience growth & revenue forecast',
    supported: false,
    basis: 'Unavailable — no live analytics telemetry imported',
    summary: 'Unsupported in frontend-only mode; speculative forecasts are intentionally omitted.',
    affectedNames: [],
    assumption: 'Requires verified external Analyze telemetry.',
  });

  return {
    asOfIso: input.nowIso,
    todayLocal,
    displayZone: input.displayZone,
    activeWorkspaces,
    systemHealth,
    allAttentionItems,
    visibleAttentionItems,
    suppressedAttentionItems,
    dailyBriefing: {
      headline,
      coverageNote,
      hardBlockerCount,
      pendingDecisionCount,
      upcomingReleaseCount,
    },
    nextBestActions,
    launch,
    activity,
    sinceAway: {
      available: Number.isFinite(prevMs),
      checkpointIso: Number.isFinite(prevMs) ? input.previousVisitIso : null,
      items: sinceAwayItems,
    },
    weeklyDigest,
    personalWins,
    whatIfScenarios,
  };
}
