import { channels, createDesk, createSessionDesk } from './fixtures.ts';
import { addEvent, ref, doctrine, type Context, type Desk } from './domain.ts';

export const scopes = {
  'ws-ai-learning-demo': 'AI Learning',
  'ws-medical-media': 'Medical Media',
  'ws-shared-edu': 'Shared Education',
  'ws-empty-channels': 'Empty workspace',
};

export class StrategyStore {
  desks = $state<Record<string, Desk>>({});
  ws = $state<string>('ws-ai-learning-demo');
  channel = $state('CHN-YT-MAIN');
  scopedSession = $state(false);
  scopedWorkspaceName = $state('');
  scopedProjectId = $state<string | null>(null);
  scopedProjectTitle = $state<string | null>(null);
  readOnly = $state(false);

  get key() {
    return this.ws + '/' + this.channel;
  }

  select(data: Context['d'], ws = this.ws, id?: string) {
    const available = channels(data, ws);
    this.ws = ws;
    this.channel = available.find((c) => c.id === id)?.id ?? available[0]?.id ?? '';
    if (this.channel && !this.desks[this.key]) {
      this.desks[this.key] = createDesk(data, ws, this.channel);
    }
  }

  enterScopedWorkspace(
    data: Context['d'],
    params: {
      workspaceId: string;
      workspaceName: string;
      niche?: string;
      projectId?: string | null;
      projectTitle?: string | null;
      readOnly?: boolean;
    },
  ) {
    const available = channels(data, params.workspaceId);
    const nextChannel = available.find((c) => c.id === this.channel)?.id ?? available[0]?.id ?? '';
    const nextKey = params.workspaceId + '/' + nextChannel;
    if (nextChannel && !this.desks[nextKey]) {
      this.desks[nextKey] = createSessionDesk(
        data,
        params.workspaceId,
        params.workspaceName,
        params.niche ?? '',
        nextChannel,
      );
    }
    if (this.ws !== params.workspaceId) this.ws = params.workspaceId;
    if (this.channel !== nextChannel) this.channel = nextChannel;
    if (!this.scopedSession) this.scopedSession = true;
    if (this.scopedWorkspaceName !== params.workspaceName) {
      this.scopedWorkspaceName = params.workspaceName;
    }
    const nextProjectId = params.projectId ?? null;
    const nextProjectTitle = params.projectTitle ?? null;
    const nextReadOnly = Boolean(params.readOnly);
    if (this.scopedProjectId !== nextProjectId) this.scopedProjectId = nextProjectId;
    if (this.scopedProjectTitle !== nextProjectTitle) this.scopedProjectTitle = nextProjectTitle;
    if (this.readOnly !== nextReadOnly) this.readOnly = nextReadOnly;
  }

  leaveScopedWorkspace(data: Context['d']) {
    if (!this.scopedSession) return;
    this.scopedSession = false;
    this.scopedWorkspaceName = '';
    this.scopedProjectId = null;
    this.scopedProjectTitle = null;
    this.readOnly = false;
    if (!(this.ws in scopes)) {
      this.select(data, 'ws-ai-learning-demo', 'CHN-YT-MAIN');
    }
  }

  recordScopedReleaseEvidenceReview(params: {
    releaseRevisionId: string;
    hypothesisIds: readonly string[];
    learningCandidateIds: readonly string[];
    note?: string;
  }): { ok: boolean; reason?: string } {
    const desk = this.desks[this.key];
    if (!desk) {
      return { ok: false, reason: 'No active channel strategy desk in this workspace.' };
    }
    if (this.scopedSession && this.readOnly) {
      desk.blocked = true;
      desk.notice =
        'Project is read-only (Paused, Completed, or Cancelled). Resume the project before recording strategic reviews.';
      return { ok: false, reason: desk.notice };
    }
    const alreadyLogged = desk.log.some(
      (entry) =>
        entry.kind === 'Release evidence linked' && entry.refs.includes(params.releaseRevisionId),
    );
    if (alreadyLogged) {
      desk.blocked = false;
      desk.notice = `Canonical release ${params.releaseRevisionId} is already linked in this channel's strategic decision ledger.`;
      return { ok: false, reason: desk.notice };
    }
    const refs = [
      params.releaseRevisionId,
      ...params.hypothesisIds,
      ...params.learningCandidateIds,
    ];
    addEvent(
      desk,
      'Release evidence linked',
      ref(doctrine(desk)),
      params.note?.trim() ||
        `Linked canonical Channels release ${params.releaseRevisionId} and Analyze evidence references (${params.hypothesisIds.length} hypotheses, ${params.learningCandidateIds.length} learning candidates). Zero fabricated telemetry.`,
      refs,
    );
    desk.blocked = false;
    desk.notice = `Recorded human-reviewed strategic link for ${params.releaseRevisionId} in the decision ledger (zero fabricated metrics).`;
    return { ok: true };
  }
}
