// Pure Leaf Scheduling Handoff Gate shared by Calendar, Channels V27, and Publishing V30 (CAL-01 Slice 2).
// Strictly acyclic: imports ONLY ./time.ts, ./model.ts, and type-only contracts from Channels/Publishing.
// Enforces D1 (canonical Calendar window policy), D2 (exact scope), and D4 (resolved DST, valid IANA zone,
// explicit offset consistency, zero undocumented fixed durations or silent grace periods).

import type { CanonicalCalendarEventRef, ReleasePackage } from '../channels/domain.ts';
import type { WindowSpec } from '../channels/publishing/contract.ts';
import type { ReadinessSnapshotLike } from '../channels/scoped-bridge.ts';
import type { CalendarSchedulingWindow, CalendarValidationFinding } from './model.ts';
import {
  evaluateSchedulingWindow,
  isValidIanaTimezone,
  parseStrictUtcMs,
  validateExplicitOffsetInstant,
  type SchedulingWindowSpec,
} from './time.ts';

export interface UnifiedHandoffGateResult {
  readonly outcome: 'valid' | 'unscheduled' | 'blocked';
  readonly reasonCodes: readonly string[];
  readonly findings: readonly CalendarValidationFinding[];
  readonly summary: string;
  readonly evidenceRefs: readonly string[];
  readonly recommendedRemediation: readonly string[];
  readonly resolvedWindowSpec: SchedulingWindowSpec | null;
}

function evaluateReadinessGateInput(
  readiness: ReadinessSnapshotLike | null | undefined,
  entityRef: string,
): CalendarValidationFinding | null {
  if (readiness === undefined) return null;
  if (readiness === null) {
    return {
      code: 'READINESS_GATE_MISSING',
      severity: 'hard-block',
      category: 'readiness',
      summary: 'Project Readiness gate has not been evaluated or signed for publishing handoff.',
      sourceRef: entityRef,
      ownerModule: 'Readiness',
      remediation: 'Complete and sign the project Readiness authorization gate before handoff.',
      affectedRefs: [entityRef],
    };
  }
  const decision = readiness.status;
  if (!readiness.current || !readiness.a) {
    return {
      code: 'READINESS_GATE_STALE_OR_UNSIGNED',
      severity: 'hard-block',
      category: 'readiness',
      summary: `Project Readiness gate is "${decision}" and has no current signed authorization.`,
      sourceRef: entityRef,
      ownerModule: 'Readiness',
      remediation: 'Re-authorize the current Readiness gate before handoff.',
      affectedRefs: [entityRef],
    };
  }
  if (decision === 'GO') return null;
  if (decision === 'CONDITIONAL GO') {
    const hasBlockingRows = readiness.live?.rows.some((r) => r.blocks) ?? false;
    const releaseExcluded = [
      ...readiness.a.scope.excluded,
      ...readiness.a.scope.prohibited.filter((p) =>
        /release|publish|distribution|archive/i.test(p),
      ),
    ];
    if (!hasBlockingRows && releaseExcluded.length === 0 && readiness.a.scope.allowed.length > 0) {
      return null;
    }
    return {
      code: 'READINESS_CONDITIONAL_UNMET',
      severity: 'hard-block',
      category: 'readiness',
      summary: `Readiness CONDITIONAL GO has unmet release conditions or excluded scope(s): ${releaseExcluded.join(', ') || 'blocking requirement'}.`,
      sourceRef: entityRef,
      ownerModule: 'Readiness',
      remediation: 'Satisfy all conditional Readiness requirements before publishing handoff.',
      affectedRefs: [entityRef],
    };
  }
  return {
    code: 'READINESS_GATE_NOT_AUTHORIZED',
    severity: 'hard-block',
    category: 'readiness',
    summary: `Project Readiness gate status "${decision}" does not authorize publishing handoff.`,
    sourceRef: entityRef,
    ownerModule: 'Readiness',
    remediation: 'Resolve Readiness blockers and obtain a current GO authorization.',
    affectedRefs: [entityRef],
  };
}

/**
 * Resolves the canonical WindowSpec for Publishing V30 `intake` from the canonical CalendarRepository
 * window when available (respecting exact canonical duration, policy, and graceSeconds — ZERO undocumented
 * fixed duration). Falls back to an explicit strict legacy snapshot ONLY when consuming a legacy
 * ChannelsFixtureDataset.calendarEvents entry that carries no canonical permittedWindow.
 */
export function resolveCanonicalWindowForIntake(input: {
  readonly workspaceId: string;
  readonly calendarRequestRef: string | null;
  readonly deliveryMode: 'direct' | 'manual' | 'assisted';
  readonly canonicalWindows?: readonly CalendarSchedulingWindow[];
  readonly legacyCalendarEvents?: readonly CanonicalCalendarEventRef[];
  readonly fallbackWindow: WindowSpec;
}): {
  readonly window: WindowSpec;
  readonly source: 'canonical-window' | 'legacy-calendar-event' | 'unresolved-local-fallback';
  readonly windowRevision: number | null;
} {
  if (!input.calendarRequestRef) {
    return {
      window: input.fallbackWindow,
      source: 'unresolved-local-fallback',
      windowRevision: null,
    };
  }

  const canonical = (input.canonicalWindows ?? []).find(
    (w) =>
      w.workspaceId === input.workspaceId &&
      (w.id === input.calendarRequestRef || w.sourceRequestRef === input.calendarRequestRef),
  );
  if (canonical && canonical.permittedWindow && canonical.status !== 'cancelled') {
    const pw = canonical.permittedWindow;
    return {
      window: {
        ref: canonical.id,
        open: pw.openUtcIso,
        end: pw.endUtcIso,
        zone: pw.zone,
        owner: input.deliveryMode === 'manual' ? 'manual' : 'local',
        policy: pw.policy,
        graceSeconds: pw.graceSeconds,
      },
      source: 'canonical-window',
      windowRevision: canonical.revision,
    };
  }

  const legacy = (input.legacyCalendarEvents ?? []).find(
    (e) => e.id === input.calendarRequestRef && e.workspaceId === input.workspaceId,
  );
  if (legacy && Number.isFinite(parseStrictUtcMs(legacy.normalizedUtcIso))) {
    const openMs = parseStrictUtcMs(legacy.normalizedUtcIso);
    // Legacy V27 fixtures store only a point instant without end bound; preserve strict 0-grace policy.
    return {
      window: {
        ref: legacy.id,
        open: legacy.normalizedUtcIso,
        end: new Date(openMs + 3_600_000).toISOString(),
        zone: legacy.timezone,
        owner: input.deliveryMode === 'manual' ? 'manual' : 'local',
        policy: 'strict',
        graceSeconds: 0,
      },
      source: 'legacy-calendar-event',
      windowRevision: null,
    };
  }

  return {
    window: { ...input.fallbackWindow, ref: input.calendarRequestRef },
    source: 'unresolved-local-fallback',
    windowRevision: null,
  };
}

/**
 * Shared validation gate for Channels V27 `validateCalendarReference`.
 * Eliminates undocumented 1-hour past-window grace (`- 3_600_000`) and fails closed on:
 * - missing/foreign workspace Calendar reference,
 * - invalid IANA timezone,
 * - unresolved DST fold (`dstAmbiguous`) or nonexistent DST gap / inconsistent explicit offset,
 * - conflict-flagged or unconfirmed/cancelled window,
 * - expired window relative to canonical `permittedWindow` policy (`strict` vs `grace` with explicit `graceSeconds`),
 * - missing/stale/blocked Readiness gate when provided.
 */
export function validateReleaseCalendarHandoff(input: {
  readonly release: ReleasePackage;
  readonly calendarEvent?: CanonicalCalendarEventRef | undefined;
  readonly canonicalWindow?: CalendarSchedulingWindow | undefined;
  readonly clockIso: string;
  readonly readinessSnapshot?: ReadinessSnapshotLike | null;
}): UnifiedHandoffGateResult {
  const { release, calendarEvent, canonicalWindow, clockIso } = input;
  const findings: CalendarValidationFinding[] = [];

  const readinessFinding = evaluateReadinessGateInput(input.readinessSnapshot, release.revisionId);
  if (readinessFinding) findings.push(readinessFinding);

  if (!release.calendarEventRef) {
    if (findings.length > 0) {
      return {
        outcome: 'blocked',
        reasonCodes: findings.map((f) => f.code),
        findings,
        summary: findings.map((f) => f.summary).join(' '),
        evidenceRefs: [release.revisionId],
        recommendedRemediation: findings.map((f) => f.remediation),
        resolvedWindowSpec: null,
      };
    }
    return {
      outcome: 'unscheduled',
      reasonCodes: ['CALENDAR_EVENT_NOT_BOUND'],
      findings: [],
      summary: 'No canonical Calendar event is linked yet.',
      evidenceRefs: [release.revisionId],
      recommendedRemediation: [
        'Link a confirmed canonical Calendar window or use an explicit manual handoff window.',
      ],
      resolvedWindowSpec: null,
    };
  }

  // Prefer canonical CalendarSchedulingWindow when supplied for exact workspaceId
  if (canonicalWindow) {
    if (canonicalWindow.workspaceId !== release.workspaceId) {
      findings.push({
        code: 'CALENDAR_EVENT_MISSING_OR_FOREIGN',
        severity: 'hard-block',
        category: 'scope',
        summary: `Canonical Calendar window "${canonicalWindow.id}" belongs to workspace "${canonicalWindow.workspaceId}", not "${release.workspaceId}".`,
        sourceRef: canonicalWindow.id,
        ownerModule: 'Calendar',
        remediation: 'Bind a canonical Calendar window owned by the active workspace.',
        affectedRefs: [release.revisionId, canonicalWindow.id],
      });
    } else if (
      canonicalWindow.projectId !== null &&
      canonicalWindow.projectId !== release.projectId
    ) {
      findings.push({
        code: 'CALENDAR_WINDOW_PROJECT_MISMATCH',
        severity: 'hard-block',
        category: 'scope',
        summary: `Canonical Calendar window "${canonicalWindow.id}" is bound to project "${canonicalWindow.projectId}", not "${release.projectId}".`,
        sourceRef: canonicalWindow.id,
        ownerModule: 'Calendar',
        remediation: 'Select a Calendar window matching the release project or workspace scope.',
        affectedRefs: [release.revisionId, canonicalWindow.id],
      });
    } else {
      if (canonicalWindow.status !== 'confirmed') {
        findings.push({
          code:
            canonicalWindow.status === 'conflict-flagged'
              ? 'CALENDAR_CONFLICT_FLAGGED'
              : canonicalWindow.status === 'past-window'
                ? 'SCHEDULED_WINDOW_IN_PAST'
                : 'CALENDAR_WINDOW_NOT_CONFIRMED',
          severity: 'hard-block',
          category: 'window',
          summary: `Calendar window "${canonicalWindow.id}" has status "${canonicalWindow.status}" and must be confirmed before handoff.`,
          sourceRef: canonicalWindow.id,
          ownerModule: 'Calendar',
          remediation: 'Confirm or reschedule the Calendar window through Calendar validation.',
          affectedRefs: [release.revisionId, canonicalWindow.id],
        });
      }

      if (canonicalWindow.schedule.kind === 'unscheduled') {
        findings.push({
          code: 'CALENDAR_WINDOW_UNSCHEDULED',
          severity: 'hard-block',
          category: 'temporal',
          summary: `Calendar window "${canonicalWindow.id}" has no resolved execution instant.`,
          sourceRef: canonicalWindow.id,
          ownerModule: 'Calendar',
          remediation: 'Resolve a valid local time and timezone in Calendar before handoff.',
          affectedRefs: [release.revisionId, canonicalWindow.id],
        });
      } else if (canonicalWindow.schedule.kind === 'wall-clock-intent') {
        if (
          canonicalWindow.schedule.resolution.kind === 'ambiguous' &&
          !canonicalWindow.schedule.selectedUtcIso
        ) {
          findings.push({
            code: 'UNRESOLVED_DST_FOLD',
            severity: 'hard-block',
            category: 'temporal',
            summary: `Calendar window "${canonicalWindow.id}" has an unresolved DST fold at ${canonicalWindow.schedule.wallIso} (${canonicalWindow.schedule.schedulingZone}).`,
            sourceRef: canonicalWindow.id,
            ownerModule: 'Calendar',
            remediation: 'Explicitly disambiguate the earlier or later DST occurrence in Calendar.',
            affectedRefs: [release.revisionId, canonicalWindow.id],
          });
        } else if (canonicalWindow.schedule.resolution.kind === 'nonexistent') {
          findings.push({
            code: 'DST_GAP_NONEXISTENT',
            severity: 'hard-block',
            category: 'temporal',
            summary: `Calendar window "${canonicalWindow.id}" targets a nonexistent DST gap time.`,
            sourceRef: canonicalWindow.id,
            ownerModule: 'Calendar',
            remediation: 'Choose a valid wall-clock time outside the DST spring-forward gap.',
            affectedRefs: [release.revisionId, canonicalWindow.id],
          });
        } else if (canonicalWindow.schedule.resolution.kind === 'invalid-zone') {
          findings.push({
            code: 'INVALID_IANA_TIMEZONE',
            severity: 'hard-block',
            category: 'temporal',
            summary: `Calendar window "${canonicalWindow.id}" uses invalid IANA timezone "${canonicalWindow.schedule.schedulingZone}".`,
            sourceRef: canonicalWindow.id,
            ownerModule: 'Calendar',
            remediation: 'Configure a valid IANA timezone in Calendar.',
            affectedRefs: [release.revisionId, canonicalWindow.id],
          });
        }
      } else if (canonicalWindow.schedule.kind === 'fixed-instant') {
        const exp = validateExplicitOffsetInstant(
          canonicalWindow.schedule.localIso,
          canonicalWindow.schedule.schedulingZone,
          canonicalWindow.schedule.utcIso,
        );
        if (!exp.ok) {
          findings.push({
            code: exp.code,
            severity: 'hard-block',
            category: 'temporal',
            summary: `Calendar window "${canonicalWindow.id}": ${exp.message}`,
            sourceRef: canonicalWindow.id,
            ownerModule: 'Calendar',
            remediation: 'Re-resolve the local instant and IANA offset in Calendar.',
            affectedRefs: [release.revisionId, canonicalWindow.id],
          });
        }
      }

      if (canonicalWindow.permittedWindow) {
        const winEval = evaluateSchedulingWindow(canonicalWindow.permittedWindow, clockIso);
        if (!winEval.valid) {
          findings.push({
            code: winEval.reasonCode,
            severity: 'hard-block',
            category: 'window',
            summary: `Calendar window "${canonicalWindow.id}" has invalid bounds or timezone (${winEval.reasonCode}).`,
            sourceRef: canonicalWindow.id,
            ownerModule: 'Calendar',
            remediation: 'Repair the canonical window bounds and timezone in Calendar.',
            affectedRefs: [release.revisionId, canonicalWindow.id],
          });
        } else if (winEval.state === 'expired') {
          findings.push({
            code: 'SCHEDULED_WINDOW_IN_PAST',
            severity: 'hard-block',
            category: 'window',
            summary: `Calendar window "${canonicalWindow.id}" expired at ${canonicalWindow.permittedWindow.endUtcIso} (policy: ${canonicalWindow.permittedWindow.policy}, grace: ${canonicalWindow.permittedWindow.graceSeconds}s).`,
            sourceRef: canonicalWindow.id,
            ownerModule: 'Calendar',
            remediation: 'Propose and authorize a new future Calendar window.',
            affectedRefs: [release.revisionId, canonicalWindow.id],
          });
        }
      }
    }

    if (findings.length > 0) {
      return {
        outcome: 'blocked',
        reasonCodes: [...new Set(findings.map((f) => f.code))],
        findings,
        summary: findings.map((f) => f.summary).join(' '),
        evidenceRefs: [release.revisionId, canonicalWindow.id],
        recommendedRemediation: [...new Set(findings.map((f) => f.remediation))],
        resolvedWindowSpec: canonicalWindow.permittedWindow,
      };
    }

    return {
      outcome: 'valid',
      reasonCodes: ['CALENDAR_REFERENCE_VERIFIED'],
      findings: [],
      summary: `Verified canonical Calendar window ${canonicalWindow.id} (r${canonicalWindow.revision}).`,
      evidenceRefs: [canonicalWindow.id, `r${canonicalWindow.revision}`],
      recommendedRemediation: [],
      resolvedWindowSpec: canonicalWindow.permittedWindow,
    };
  }

  // Legacy Channels V27 CanonicalCalendarEventRef path (strict D4 + zero undocumented 1h grace)
  if (!calendarEvent || calendarEvent.workspaceId !== release.workspaceId) {
    findings.push({
      code: 'CALENDAR_EVENT_MISSING_OR_FOREIGN',
      severity: 'hard-block',
      category: 'scope',
      summary: `Referenced Calendar event ${release.calendarEventRef} is missing or belongs to another workspace.`,
      sourceRef: release.calendarEventRef,
      ownerModule: 'Calendar',
      remediation: 'Bind a valid Calendar event in the active workspace.',
      affectedRefs: [release.revisionId],
    });
  } else {
    const zone = calendarEvent.timezone.trim();
    if (!zone) {
      findings.push({
        code: 'CALENDAR_TIMEZONE_MISSING',
        severity: 'hard-block',
        category: 'temporal',
        summary: `Calendar event ${calendarEvent.id} is missing an explicit timezone.`,
        sourceRef: calendarEvent.id,
        ownerModule: 'Calendar',
        remediation: 'Specify an explicit IANA timezone in Calendar.',
        affectedRefs: [release.revisionId, calendarEvent.id],
      });
    } else if (!isValidIanaTimezone(zone)) {
      findings.push({
        code: 'INVALID_IANA_TIMEZONE',
        severity: 'hard-block',
        category: 'temporal',
        summary: `Calendar event ${calendarEvent.id} specifies invalid IANA timezone "${calendarEvent.timezone}".`,
        sourceRef: calendarEvent.id,
        ownerModule: 'Calendar',
        remediation: 'Configure a valid IANA timezone in Calendar.',
        affectedRefs: [release.revisionId, calendarEvent.id],
      });
    } else {
      const explicit = validateExplicitOffsetInstant(
        calendarEvent.scheduledLocalIso,
        zone,
        calendarEvent.normalizedUtcIso,
      );
      if (!explicit.ok) {
        findings.push({
          code: explicit.code,
          severity: 'hard-block',
          category: 'temporal',
          summary: `Calendar event ${calendarEvent.id}: ${explicit.message}`,
          sourceRef: calendarEvent.id,
          ownerModule: 'Calendar',
          remediation:
            'Resolve local timestamp and explicit offset consistently with the IANA zone.',
          affectedRefs: [release.revisionId, calendarEvent.id],
        });
      }
    }

    if (calendarEvent.dstAmbiguous) {
      findings.push({
        code: 'DST_TRANSITION_AMBIGUITY',
        severity: 'hard-block',
        category: 'temporal',
        summary: `Calendar event ${calendarEvent.id} falls in an unresolved DST transition fold (${calendarEvent.scheduledLocalIso} ${calendarEvent.timezone}); explicit disambiguation is required before handoff.`,
        sourceRef: calendarEvent.id,
        ownerModule: 'Calendar',
        remediation:
          'Explicitly disambiguate earlier or later DST occurrence in Calendar before dispatch.',
        affectedRefs: [release.revisionId, calendarEvent.id],
      });
    }

    if (calendarEvent.status === 'conflict-flagged') {
      findings.push({
        code: 'CALENDAR_CONFLICT_FLAGGED',
        severity: 'hard-block',
        category: 'channel',
        summary: `Calendar event ${calendarEvent.id} is conflict-flagged and blocked from handoff.`,
        sourceRef: calendarEvent.id,
        ownerModule: 'Calendar',
        remediation: 'Resolve the scheduling conflict in Calendar before handoff.',
        affectedRefs: [release.revisionId, calendarEvent.id],
      });
    }

    const nowMs = parseStrictUtcMs(clockIso);
    const eventMs = parseStrictUtcMs(calendarEvent.normalizedUtcIso);
    // Zero undocumented 1-hour past-window grace: expired strictly when past nowMs (unless canonical grace policy exists).
    if (
      calendarEvent.status === 'past-window' ||
      !Number.isFinite(eventMs) ||
      (Number.isFinite(nowMs) && eventMs < nowMs)
    ) {
      findings.push({
        code: 'SCHEDULED_WINDOW_IN_PAST',
        severity: 'hard-block',
        category: 'window',
        summary: `Calendar event ${calendarEvent.id} (${calendarEvent.scheduledLocalIso} ${calendarEvent.timezone}) is in the past relative to ${clockIso}.`,
        sourceRef: calendarEvent.id,
        ownerModule: 'Calendar',
        remediation:
          'Propose a new future Calendar window; past windows are never silently granted grace.',
        affectedRefs: [release.revisionId, calendarEvent.id],
      });
    }
  }

  if (findings.length > 0) {
    const codes = new Set(findings.map((f) => f.code));
    if (codes.has('DST_TRANSITION_AMBIGUITY')) codes.add('UNRESOLVED_DST_FOLD');
    return {
      outcome: 'blocked',
      reasonCodes: [...codes],
      findings,
      summary: findings.map((f) => f.summary).join(' '),
      evidenceRefs: [release.revisionId, ...(calendarEvent ? [calendarEvent.id] : [])],
      recommendedRemediation: [...new Set(findings.map((f) => f.remediation))],
      resolvedWindowSpec: null,
    };
  }

  return {
    outcome: 'valid',
    reasonCodes: ['CALENDAR_REFERENCE_VERIFIED'],
    findings: [],
    summary: `Linked to Calendar event ${calendarEvent!.id} (${calendarEvent!.scheduledLocalIso} ${calendarEvent!.timezone}).`,
    evidenceRefs: [calendarEvent!.id],
    recommendedRemediation: [],
    resolvedWindowSpec: null,
  };
}

/**
 * Unified Scheduling Gate for Publishing V30 `preflight(...)`.
 * Validates pinned release `WindowSpec` against:
 * 1. Canonical `CalendarSchedulingWindow` (preferred when present in exact workspace scope), or
 * 2. Legacy `CanonicalCalendarEventRef` (fallback compatibility for demo fixtures),
 * enforcing valid IANA zone, canonical window bounds/policy (strict vs grace), exact pinned open/end/policy match,
 * resolved DST, non-conflict status, executable owner, and optional Readiness gate.
 */
export function validatePublishingWindowGate(input: {
  readonly workspaceId: string;
  readonly releaseRevisionId: string;
  readonly route: 'direct' | 'manual' | 'assisted';
  readonly window: WindowSpec;
  readonly expectedCalendarRequestRef: string | null;
  readonly simulation: boolean;
  readonly riskMissedDeadline: boolean;
  readonly nowIso: string;
  readonly canonicalWindows?: readonly CalendarSchedulingWindow[];
  readonly legacyCalendarEvents: readonly CanonicalCalendarEventRef[];
  readonly readinessSnapshot?: ReadinessSnapshotLike | null;
}): {
  readonly pass: boolean;
  readonly reason: string;
  readonly reasonCodes: readonly string[];
  readonly evidence: readonly string[];
  readonly validUntil: string | null;
} {
  const { window: w, workspaceId, nowIso } = input;
  const reasonCodes: string[] = [];
  const evidence = [w.ref ?? 'Immediate fixture window', w.owner];

  const readinessFinding = evaluateReadinessGateInput(
    input.readinessSnapshot,
    input.releaseRevisionId,
  );
  if (readinessFinding) {
    return {
      pass: false,
      reason: readinessFinding.summary,
      reasonCodes: [readinessFinding.code],
      evidence,
      validUntil: w.end,
    };
  }

  if (input.riskMissedDeadline) {
    return {
      pass: false,
      reason: 'Calendar window missed or unconfirmed',
      reasonCodes: ['SIMULATED_MISSED_DEADLINE'],
      evidence,
      validUntil: w.end,
    };
  }

  if (!isValidIanaTimezone(w.zone)) {
    return {
      pass: false,
      reason: 'Invalid IANA timezone',
      reasonCodes: ['INVALID_IANA_TIMEZONE'],
      evidence,
      validUntil: w.end,
    };
  }

  const executable = input.route === 'manual' ? w.owner === 'manual' : w.owner === 'local';
  if (!executable) {
    return {
      pass: false,
      reason: 'Execution owner unavailable in this simulation',
      reasonCodes: ['EXECUTION_OWNER_UNAVAILABLE'],
      evidence,
      validUntil: w.end,
    };
  }

  const winEval = evaluateSchedulingWindow(
    {
      openUtcIso: w.open,
      endUtcIso: w.end,
      zone: w.zone,
      inclusivity: 'half-open',
      policy: w.policy,
      graceSeconds: w.graceSeconds,
    },
    nowIso,
  );
  if (!winEval.valid) {
    return {
      pass: false,
      reason:
        winEval.reasonCode === 'INVALID_IANA_TIMEZONE'
          ? 'Invalid IANA timezone'
          : 'Invalid UTC window',
      reasonCodes: [winEval.reasonCode],
      evidence,
      validUntil: w.end,
    };
  }
  if (winEval.state === 'before-open') {
    return {
      pass: false,
      reason: 'Window has not opened',
      reasonCodes: ['WINDOW_NOT_YET_OPEN'],
      evidence,
      validUntil: w.end,
    };
  }
  if (winEval.state === 'expired') {
    return {
      pass: false,
      reason: `Expired · ${w.policy} · request Calendar review`,
      reasonCodes: ['WINDOW_EXPIRED'],
      evidence,
      validUntil: w.end,
    };
  }

  const canonical = w.ref
    ? (input.canonicalWindows ?? []).find(
        (cw) =>
          cw.workspaceId === workspaceId && (cw.id === w.ref || cw.sourceRequestRef === w.ref),
      )
    : undefined;

  const scheduleMatches =
    input.simulation ||
    w.ref === input.expectedCalendarRequestRef ||
    Boolean(
      canonical &&
      input.expectedCalendarRequestRef &&
      canonical.sourceRequestRef === input.expectedCalendarRequestRef,
    );
  if (!scheduleMatches) {
    return {
      pass: false,
      reason: 'Calendar window reference does not match Distribution request',
      reasonCodes: ['CALENDAR_REQUEST_REF_MISMATCH'],
      evidence,
      validUntil: w.end,
    };
  }

  if (w.ref) {
    if (canonical) {
      evidence.push(`r${canonical.revision}`);
      if (canonical.status !== 'confirmed') {
        reasonCodes.push('CALENDAR_WINDOW_NOT_CONFIRMED');
        return {
          pass: false,
          reason: `Calendar window ${canonical.id} is "${canonical.status}" (must be confirmed)`,
          reasonCodes,
          evidence,
          validUntil: w.end,
        };
      }
      if (
        canonical.schedule.kind === 'wall-clock-intent' &&
        canonical.schedule.resolution.kind !== 'valid' &&
        !canonical.schedule.selectedUtcIso
      ) {
        reasonCodes.push('UNRESOLVED_DST_FOLD');
        return {
          pass: false,
          reason: `Calendar window ${canonical.id} has unresolved DST ambiguity or gap`,
          reasonCodes,
          evidence,
          validUntil: w.end,
        };
      }
      const pw = canonical.permittedWindow;
      if (
        !pw ||
        !isValidIanaTimezone(pw.zone) ||
        parseStrictUtcMs(pw.openUtcIso) !== parseStrictUtcMs(w.open) ||
        parseStrictUtcMs(pw.endUtcIso) !== parseStrictUtcMs(w.end) ||
        pw.zone !== w.zone ||
        pw.policy !== w.policy ||
        pw.graceSeconds !== w.graceSeconds
      ) {
        reasonCodes.push('STALE_CALENDAR_WINDOW_SNAPSHOT');
        return {
          pass: false,
          reason:
            'Pinned release window snapshot no longer matches canonical Calendar window; branch a new revision and re-authorize',
          reasonCodes,
          evidence,
          validUntil: w.end,
        };
      }
      return {
        pass: true,
        reason: 'Current evidence accepted',
        reasonCodes: ['CANONICAL_WINDOW_VERIFIED'],
        evidence,
        validUntil: w.end,
      };
    }

    // Legacy ChannelsFixtureDataset.calendarEvents compatibility path
    const event = input.legacyCalendarEvents.find(
      (e) => e.id === w.ref && e.workspaceId === workspaceId,
    );
    if (
      !event ||
      !isValidIanaTimezone(event.timezone) ||
      event.status !== 'confirmed' ||
      event.dstAmbiguous ||
      parseStrictUtcMs(event.normalizedUtcIso) !== parseStrictUtcMs(w.open) ||
      event.timezone !== w.zone
    ) {
      reasonCodes.push('CALENDAR_WINDOW_MISSED_OR_DIVERGED');
      return {
        pass: false,
        reason: 'Calendar window missed or unconfirmed',
        reasonCodes,
        evidence,
        validUntil: w.end,
      };
    }
  }

  return {
    pass: true,
    reason: 'Current evidence accepted',
    reasonCodes: ['SCHEDULE_GATE_VERIFIED'],
    evidence,
    validUntil: w.end,
  };
}
