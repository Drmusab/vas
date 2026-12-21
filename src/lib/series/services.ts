import { createResearchFixtures, createSessionResearchState } from '../research/fixtures.ts';
import { isStoredResearchState } from '../research/domain.ts';
import { researchSkills } from '../research/registry.generated.ts';
import type { ResearchState } from '../research/models';
import type {
  ResearchReference,
  SeriesResearchAdapter,
  SeriesSkillCatalog,
  SeriesNativeAdapter,
  SeriesUndoAdapter,
} from './models';
import { inspectResearchReference } from './validators.ts';

function isFixtureResearchWorkspace(id: string): id is 'vas-workspace' | 'medical-media' {
  return id === 'vas-workspace' || id === 'medical-media';
}

/** Read-only adapter over canonical Research Lab records; no evidence is persisted in SeriesState. */
export class MockSeriesResearchAdapter implements SeriesResearchAdapter {
  private snapshot: ResearchState;
  private provider: (() => ResearchState) | undefined;
  private readonly workspaceId: string;
  private readonly storageKey: string | null;
  constructor(
    provider?: () => ResearchState,
    workspaceId: string = 'vas-workspace',
    workspaceName?: string,
  ) {
    this.provider = provider;
    this.workspaceId = workspaceId;
    this.storageKey = isFixtureResearchWorkspace(workspaceId)
      ? workspaceId === 'medical-media'
        ? 'vas-research-lab-v3.1-medical-media'
        : 'vas-research-lab-v3.1'
      : null;
    const initial = provider?.();
    if (initial?.workspace.id === this.workspaceId) {
      this.snapshot = structuredClone(initial);
    } else if (isFixtureResearchWorkspace(workspaceId)) {
      this.snapshot = structuredClone(createResearchFixtures(workspaceId));
    } else {
      this.snapshot = structuredClone(
        createSessionResearchState({
          workspaceId,
          name: workspaceName ?? workspaceId,
        }),
      );
    }
  }
  load() {
    return structuredClone(this.snapshot);
  }
  inspect(reference: ResearchReference) {
    return inspectResearchReference(reference, this.snapshot);
  }
  refresh() {
    if (this.provider) {
      const value = this.provider();
      if (
        value.workspace.id === this.workspaceId &&
        isStoredResearchState(
          value,
          researchSkills.map((skill) => skill.id),
        )
      )
        this.snapshot = structuredClone(value);
      return;
    }
    if (!this.storageKey || typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return;
      const value: unknown = JSON.parse(raw);
      if (
        value &&
        typeof value === 'object' &&
        'data' in value &&
        isStoredResearchState(
          value.data,
          researchSkills.map((skill) => skill.id),
        ) &&
        value.data.workspace.id === this.workspaceId
      )
        this.snapshot = structuredClone(value.data);
    } catch {
      /* Invalid or unavailable external data never changes canonical Research records. */
    }
  }
}
export class RegistrySeriesSkillCatalog implements SeriesSkillCatalog {
  skills() {
    return structuredClone(researchSkills);
  }
  resolve(id: string) {
    const exact = researchSkills.find((skill) => skill.id === id);
    if (exact) return structuredClone(exact);
    const aliases = researchSkills.filter((skill) => skill.name === id);
    return aliases.length === 1 ? structuredClone(aliases[0]) : undefined;
  }
}
export const unavailableSeriesNativeAdapter: SeriesNativeAdapter = {
  connected: false,
  async request() {
    return {
      available: false,
      reason: 'No Series Studio Tauri command or executable skill runtime is connected in Gate A.',
    };
  },
};
export const seriesUndoAdapter: SeriesUndoAdapter = {
  available: false,
  reason:
    'No shared VAS undo service exists in this checkout. Reviewed restore-as-new-revision is available locally.',
};
