import { createResearchFixtures } from '../research/fixtures.ts';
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

/** Read-only adapter over canonical Research Lab records; no evidence is persisted in SeriesState. */
export class MockSeriesResearchAdapter implements SeriesResearchAdapter {
  private snapshot: ResearchState;
  private provider: (() => ResearchState) | undefined;
  private readonly workspaceId: 'vas-workspace' | 'medical-media';
  private readonly storageKey: string;
  constructor(
    provider?: () => ResearchState,
    workspaceId: 'vas-workspace' | 'medical-media' = 'vas-workspace',
  ) {
    this.provider = provider;
    this.workspaceId = workspaceId;
    this.storageKey =
      workspaceId === 'medical-media'
        ? 'vas-research-lab-v3.1-medical-media'
        : 'vas-research-lab-v3.1';
    const initial = provider?.();
    this.snapshot = structuredClone(
      initial?.workspace.id === this.workspaceId ? initial : createResearchFixtures(workspaceId),
    );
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
    if (typeof localStorage === 'undefined') return;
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
