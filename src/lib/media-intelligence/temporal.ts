import type {
  LibraryAssetFixture,
  MediaObservation,
  MediaTarget,
  SearchModality,
  TranscriptSegment,
} from './models.ts';
import { validateMediaSegment } from './validators.ts';

export const SPINE_TRACK_MODALITIES: readonly SearchModality[] = [
  'transcript',
  'visual',
  'ocr',
  'audio',
];

export interface SpineMarkerLayout {
  observation: MediaObservation;
  startMs: number;
  endMs: number;
  leftPct: number;
  widthPct: number;
  lane: number;
}

export interface SpineTrackLayout {
  modality: SearchModality;
  laneCount: number;
  markers: SpineMarkerLayout[];
}

export interface ContextLayer {
  available: boolean;
  startMs?: number;
  endMs?: number;
  text?: string;
  sourceLabel?: string;
  direction?: 'ltr' | 'rtl' | 'auto';
  unavailableReason?: string;
}

export interface ContextWindow {
  before: ContextLayer;
  matched: ContextLayer;
  after: ContextLayer;
  totalRangeMs?: { startMs: number; endMs: number };
}

export function formatTimecode(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) {
    return '00:00';
  }
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0
    ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`;
}

export function formatTimeRange(startMs: number, endMs: number): string {
  return `${formatTimecode(startMs)} – ${formatTimecode(endMs)}`;
}

export function clampSeekMs(ms: number, durationMs: number | null | undefined): number {
  if (
    !Number.isFinite(ms) ||
    durationMs === null ||
    durationMs === undefined ||
    !Number.isFinite(durationMs) ||
    durationMs <= 0
  ) {
    return 0;
  }
  return Math.max(0, Math.min(Math.round(ms), Math.round(durationMs)));
}

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.max(1, Math.min(8, Math.round(zoom * 4) / 4));
}

export function getTemporalMatches(
  observations: readonly MediaObservation[],
  assetId: string,
  assetDurationMs?: number | null,
): MediaObservation[] {
  return observations
    .filter((obs) => {
      if (obs.target.kind !== 'segment') return false;
      if (obs.target.segment.assetId !== assetId) return false;
      return validateMediaSegment(obs.target.segment, assetDurationMs).valid;
    })
    .toSorted((a, b) => {
      const aSeg = a.target.kind === 'segment' ? a.target.segment : null;
      const bSeg = b.target.kind === 'segment' ? b.target.segment : null;
      const startDiff = (aSeg?.startMs ?? 0) - (bSeg?.startMs ?? 0);
      if (startDiff !== 0) return startDiff;
      const endDiff = (aSeg?.endMs ?? 0) - (bSeg?.endMs ?? 0);
      if (endDiff !== 0) return endDiff;
      return a.id.localeCompare(b.id);
    });
}

export function computeTrackLayouts(
  observations: readonly MediaObservation[],
  assetId: string,
  durationMs: number | null | undefined,
): SpineTrackLayout[] {
  const validDuration =
    durationMs !== null &&
    durationMs !== undefined &&
    Number.isFinite(durationMs) &&
    durationMs > 0;
  const temporal = validDuration ? getTemporalMatches(observations, assetId, durationMs) : [];

  return SPINE_TRACK_MODALITIES.map((modality) => {
    const items = temporal.filter((obs) => obs.modality === modality);
    const laneEnds: number[] = [];
    const markers: SpineMarkerLayout[] = [];

    for (const obs of items) {
      if (obs.target.kind !== 'segment' || !validDuration) continue;
      const { startMs, endMs } = obs.target.segment;
      let lane = laneEnds.findIndex((laneEnd) => laneEnd <= startMs);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(endMs);
      } else {
        laneEnds[lane] = endMs;
      }
      const leftPct = Math.max(0, Math.min(100, (startMs / durationMs) * 100));
      const rawWidthPct = ((endMs - startMs) / durationMs) * 100;
      const widthPct = Math.max(0.8, Math.min(100 - leftPct, rawWidthPct));
      markers.push({
        observation: obs,
        startMs,
        endMs,
        leftPct,
        widthPct,
        lane,
      });
    }

    return {
      modality,
      laneCount: Math.max(1, laneEnds.length),
      markers,
    };
  });
}

export function getTimeTicks(
  durationMs: number | null | undefined,
  tickCount = 8,
): { ms: number; pct: number; label: string }[] {
  if (
    durationMs === null ||
    durationMs === undefined ||
    !Number.isFinite(durationMs) ||
    durationMs <= 0
  ) {
    return [];
  }
  const steps = Math.max(2, tickCount);
  const ticks: { ms: number; pct: number; label: string }[] = [];
  for (let i = 0; i <= steps; i++) {
    const ms = Math.round((durationMs * i) / steps);
    ticks.push({
      ms,
      pct: (i / steps) * 100,
      label: formatTimecode(ms),
    });
  }
  return ticks;
}

/**
 * Derive Before / Matched / After context strictly from actual fixture transcript or
 * timed observation records. Never fabricates surrounding text when unavailable.
 */
export function getContextWindow(
  asset: LibraryAssetFixture | undefined,
  transcripts: readonly TranscriptSegment[],
  observations: readonly MediaObservation[],
  target: MediaTarget | undefined,
  expandedSteps = 1,
): ContextWindow {
  if (!asset || !target) {
    return {
      before: { available: false, unavailableReason: 'No source selected.' },
      matched: { available: false, unavailableReason: 'No match selected.' },
      after: { available: false, unavailableReason: 'No source selected.' },
    };
  }

  if (target.kind === 'asset' || asset.mediaType === 'image' || !asset.durationMs) {
    const assetObs = observations.filter((obs) => {
      const id = obs.target.kind === 'asset' ? obs.target.assetId : obs.target.segment.assetId;
      return id === asset.id;
    });
    return {
      before: {
        available: false,
        unavailableReason:
          asset.mediaType === 'image'
            ? 'Still image asset — no preceding temporal context.'
            : 'Asset-level match — select a temporal segment to inspect preceding context.',
      },
      matched: {
        available: true,
        text: asset.description,
        sourceLabel: `${asset.title} (${assetObs.length} observations)`,
      },
      after: {
        available: false,
        unavailableReason:
          asset.mediaType === 'image'
            ? 'Still image asset — no following temporal context.'
            : 'Asset-level match — select a temporal segment to inspect following context.',
      },
    };
  }

  const { startMs, endMs } = target.segment;
  const steps = Math.max(1, Math.min(3, expandedSteps));
  const assetTranscripts = transcripts
    .filter((seg) => seg.assetId === asset.id)
    .toSorted((a, b) => a.startMs - b.startMs);

  if (assetTranscripts.length > 0) {
    const matchedSegments = assetTranscripts.filter(
      (seg) => seg.endMs > startMs && seg.startMs < endMs,
    );
    const firstMatchedIdx =
      matchedSegments.length > 0
        ? assetTranscripts.indexOf(matchedSegments[0])
        : assetTranscripts.findIndex((seg) => seg.startMs >= startMs);
    const lastMatchedIdx =
      matchedSegments.length > 0
        ? assetTranscripts.indexOf(matchedSegments[matchedSegments.length - 1])
        : firstMatchedIdx;

    const beforeSegments =
      firstMatchedIdx > 0
        ? assetTranscripts.slice(Math.max(0, firstMatchedIdx - steps), firstMatchedIdx)
        : [];
    const afterSegments =
      lastMatchedIdx >= 0 && lastMatchedIdx < assetTranscripts.length - 1
        ? assetTranscripts.slice(lastMatchedIdx + 1, lastMatchedIdx + 1 + steps)
        : [];

    const matchedText =
      matchedSegments.length > 0
        ? matchedSegments.map((s) => s.text).join(' ')
        : observations.find(
            (o) =>
              o.target.kind === 'segment' &&
              o.target.segment.assetId === asset.id &&
              o.target.segment.startMs === startMs &&
              o.target.segment.endMs === endMs,
          )?.matchedSnippet;

    const beforeLayer: ContextLayer = beforeSegments.length
      ? {
          available: true,
          startMs: beforeSegments[0].startMs,
          endMs: beforeSegments[beforeSegments.length - 1].endMs,
          text: beforeSegments.map((s) => s.text).join(' '),
          sourceLabel: `${beforeSegments[0].speakerLabel} · ${formatTimeRange(beforeSegments[0].startMs, beforeSegments[beforeSegments.length - 1].endMs)}`,
          direction: beforeSegments[0].direction,
        }
      : {
          available: false,
          unavailableReason: 'Start of indexed transcript — no earlier fixture segments.',
        };

    const matchedLayer: ContextLayer = matchedText
      ? {
          available: true,
          startMs,
          endMs,
          text: matchedText,
          sourceLabel: `${matchedSegments[0]?.speakerLabel ?? 'Matched observation'} · ${formatTimeRange(startMs, endMs)}`,
          direction: matchedSegments[0]?.direction ?? 'auto',
        }
      : {
          available: false,
          startMs,
          endMs,
          unavailableReason: 'No transcript text aligns with this time interval.',
        };

    const afterLayer: ContextLayer = afterSegments.length
      ? {
          available: true,
          startMs: afterSegments[0].startMs,
          endMs: afterSegments[afterSegments.length - 1].endMs,
          text: afterSegments.map((s) => s.text).join(' '),
          sourceLabel: `${afterSegments[0].speakerLabel} · ${formatTimeRange(afterSegments[0].startMs, afterSegments[afterSegments.length - 1].endMs)}`,
          direction: afterSegments[0].direction,
        }
      : {
          available: false,
          unavailableReason: 'End of indexed transcript — no subsequent fixture segments.',
        };

    return {
      before: beforeLayer,
      matched: matchedLayer,
      after: afterLayer,
      totalRangeMs: {
        startMs: beforeLayer.startMs ?? startMs,
        endMs: afterLayer.endMs ?? endMs,
      },
    };
  }

  // Fallback to timed observations when asset has no transcript (e.g. visual-only B-roll)
  const temporalObs = getTemporalMatches(observations, asset.id, asset.durationMs);
  const priorObs = temporalObs
    .filter((o) => o.target.kind === 'segment' && o.target.segment.endMs <= startMs)
    .slice(-steps);
  const currentObs = temporalObs.filter(
    (o) =>
      o.target.kind === 'segment' &&
      o.target.segment.endMs > startMs &&
      o.target.segment.startMs < endMs,
  );
  const nextObs = temporalObs
    .filter((o) => o.target.kind === 'segment' && o.target.segment.startMs >= endMs)
    .slice(0, steps);

  return {
    before:
      priorObs.length > 0 && priorObs[0].target.kind === 'segment'
        ? {
            available: true,
            startMs: priorObs[0].target.segment.startMs,
            endMs:
              priorObs[priorObs.length - 1].target.kind === 'segment'
                ? (
                    priorObs[priorObs.length - 1].target as {
                      kind: 'segment';
                      segment: { endMs: number };
                    }
                  ).segment.endMs
                : startMs,
            text: priorObs.map((o) => `${o.label}: ${o.description}`).join(' · '),
            sourceLabel: 'Prior visual/audio observation',
          }
        : {
            available: false,
            unavailableReason: 'No transcript or earlier timed observations available in fixtures.',
          },
    matched:
      currentObs.length > 0
        ? {
            available: true,
            startMs,
            endMs,
            text: currentObs.map((o) => o.matchedSnippet ?? o.description).join(' · '),
            sourceLabel: `${currentObs[0].modality.toUpperCase()} · ${formatTimeRange(startMs, endMs)}`,
          }
        : {
            available: false,
            startMs,
            endMs,
            unavailableReason: 'No indexed observation text covers this segment.',
          },
    after:
      nextObs.length > 0 && nextObs[0].target.kind === 'segment'
        ? {
            available: true,
            startMs: nextObs[0].target.segment.startMs,
            endMs:
              nextObs[nextObs.length - 1].target.kind === 'segment'
                ? (
                    nextObs[nextObs.length - 1].target as {
                      kind: 'segment';
                      segment: { endMs: number };
                    }
                  ).segment.endMs
                : endMs,
            text: nextObs.map((o) => `${o.label}: ${o.description}`).join(' · '),
            sourceLabel: 'Following visual/audio observation',
          }
        : {
            available: false,
            unavailableReason:
              'No transcript or subsequent timed observations available in fixtures.',
          },
    totalRangeMs: { startMs, endMs },
  };
}
