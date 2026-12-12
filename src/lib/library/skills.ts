import { researchSkills, registrySnapshot } from '../ai-system/registry.generated.ts';
import type {
  AssetRecord,
  CrossModuleHandoffPreview,
  DownstreamModule,
  ID,
  LibraryAdvisorInsight,
  LibrarySkillAdapter,
  LibraryWorkspaceDataset,
} from './models.ts';
import {
  deriveAssetAvailability,
  deriveIntegrityState,
  evaluateStorageResilience,
} from './storage.ts';
import { evaluateRightsContext, getDefaultRightsContext } from './rights.ts';
import { resolveRenditions } from './validators.ts';

export const LIBRARY_REGISTRY_STATS = {
  totalSkills: registrySnapshot.totalSkills,
  stageCount: registrySnapshot.stages.length,
  totalScripts: registrySnapshot.totalScripts,
  totalFindings: registrySnapshot.totalFindings,
  generated: registrySnapshot.generated,
} as const;

const REQUESTED_LIBRARY_SKILLS: readonly {
  requestedId: string;
  integrationRole: string;
  inputContract: string;
  outputContract: string;
  limitations: string;
}[] = [
  {
    requestedId: 'story-asset-manifest',
    integrationRole: 'Required asset inventory and canonical references',
    inputContract: 'Project scope + AssetUsageReference[] + pinned version bindings',
    outputContract: 'Non-duplicating required asset manifest preview',
    limitations: 'Read-only preview; does not mutate Library or Blueprint records.',
  },
  {
    requestedId: 'auto-b-roll-scraper-skill',
    integrationRole: 'Candidate stock-media intake preview',
    inputContract: 'Visual requirement brief + license filter constraints',
    outputContract: 'Candidate ingest fixture shortlist awaiting human rights review',
    limitations: 'Network scraping and file downloads are disabled in frontend-only mode.',
  },
  {
    requestedId: 'story-to-b-roll-finder-skill',
    integrationRole: 'Linking discovery suggestions to canonical assets',
    inputContract: 'Story beats + Library canonical Asset IDs',
    outputContract: 'Non-destructive candidate link preview (requires owner review)',
    limitations: 'Does not execute semantic search or auto-link Storyboard panels.',
  },
  {
    requestedId: 'video-editor-handoff-skill',
    integrationRole: 'Asset-reference handoff preparation for Studio',
    inputContract: 'AssetRecord + pinned AssetVersion + proxy rendition ref + rights context',
    outputContract: 'Version-pinned Studio handoff preview payload',
    limitations: 'Preview only; never inserts clips onto a Studio timeline.',
  },
  {
    requestedId: 'nle-project-setup-skill',
    integrationRole: 'Media inventory compatibility references',
    inputContract: 'Project Portability Manifest + technical codec/fps metadata',
    outputContract: 'NLE compatibility checklist preview',
    limitations: 'Does not create NLE project files or read local OS disks.',
  },
  {
    requestedId: 'generated-media-review-skill',
    integrationRole: 'Generated-media provenance & review references',
    inputContract: 'AssetProvenance (ai-generated/synthetic) + LicenseRecord',
    outputContract: 'Provenance and disclosure review checklist',
    limitations: 'Never certifies commercial rights or publication clearance.',
  },
  {
    requestedId: 'export-qc-delivery-skill',
    integrationRole: 'Imported delivery-validation receipt references',
    inputContract: 'AssetVersion + FileVerificationReceipt + target delivery spec',
    outputContract: 'Read-only QC receipt reference summary',
    limitations: 'Does not probe real media streams or run external QC tools.',
  },
];

export function resolveLibrarySkillAdapters(): LibrarySkillAdapter[] {
  return REQUESTED_LIBRARY_SKILLS.map((spec) => {
    const match = researchSkills.find(
      (item) => item.id === spec.requestedId || item.name === spec.requestedId,
    );
    return {
      requestedId: spec.requestedId,
      skillId: match?.id ?? spec.requestedId,
      name: match?.name ?? spec.requestedId,
      integrationRole: spec.integrationRole,
      lifecycleStage: match?.lifecycleStage ?? 'Unmapped',
      registryStatus: match?.registryStatus ?? 'unavailable',
      auditStatus: match?.manifest.auditStatus ?? 'Historical metadata unavailable',
      findingCount: match?.findingCount ?? 0,
      scriptCount: match?.scriptCount ?? 0,
      connectionStatus: 'Skill Adapter — Not Connected',
      executable: false,
      inputContract: spec.inputContract,
      outputContract: spec.outputContract,
      limitations: spec.limitations,
    };
  });
}

export function buildLibraryAdvisorInsights(
  workspaceId: ID,
  dataset: LibraryWorkspaceDataset,
  selectedAsset?: AssetRecord,
): LibraryAdvisorInsight[] {
  const insights: LibraryAdvisorInsight[] = [];
  const assets = dataset.assets.filter((a) => a.workspaceId === workspaceId);
  const project = dataset.projects.find((p) => p.workspaceId === workspaceId);

  // 1. Relink reminders
  const missingFiles = dataset.fileInstances.filter((f) => {
    if (f.availability !== 'missing') return false;
    if (f.owner.kind === 'original') {
      const { assetVersionId } = f.owner;
      const v = dataset.versions.find((ver) => ver.id === assetVersionId);
      return v && assets.some((a) => a.id === v.assetId);
    }
    return false;
  });
  if (missingFiles.length > 0) {
    insights.push({
      id: 'adv-relink',
      category: 'relink',
      severity: 'critical',
      title: `${missingFiles.length} missing original File Instance(s) need relink review`,
      detail:
        'Open Relink Resolver to compare checksums and technical metadata. Never relink by filename alone.',
      actionLabel: 'Open Relink Resolver',
    });
  }

  // 2. Pending duplicate review
  const pendingDups = dataset.duplicates.filter(
    (d) => d.workspaceId === workspaceId && d.disposition === 'pending',
  );
  if (pendingDups.length > 0) {
    insights.push({
      id: 'adv-dups',
      category: 'duplicates',
      severity: 'warning',
      title: `${pendingDups.length} duplicate relationship(s) awaiting manual disposition`,
      detail:
        'Includes matching-checksum copies with distinct rights records that must remain legally separate.',
      actionLabel: 'Open Duplicate Inspector',
    });
  }

  // 3. Storage resilience & integrity checks
  const resilienceIssues = assets.filter((a) => {
    const rep = evaluateStorageResilience(a, dataset);
    return rep.severity !== 'ok';
  });
  if (resilienceIssues.length > 0) {
    insights.push({
      id: 'adv-resilience',
      category: 'resilience',
      severity: 'warning',
      title: `${resilienceIssues.length} asset(s) have single-copy, offline, proxy-only, or integrity warnings`,
      detail:
        'Inspect Storage Resilience Map before simulating transfers or removals; proxies never replace canonical originals.',
      assetId: resilienceIssues[0].id,
    });
  }

  // 4. Rights documentation reminders
  const rightsAttention = assets.filter((a) => {
    const prov = dataset.provenances.find((p) => p.assetId === a.id);
    const ctx = getDefaultRightsContext(
      workspaceId,
      project?.id ?? 'default',
      a.id,
      a.currentVersionId,
      project
        ? {
            intendedUse: project.intendedUse,
            platform: project.platform,
            territory: project.territory,
            commercialUse: project.commercialUse,
          }
        : undefined,
    );
    return evaluateRightsContext(ctx, dataset.licenses, prov).status !== 'CLEARED_FOR_USE';
  });
  if (rightsAttention.length > 0) {
    insights.push({
      id: 'adv-rights',
      category: 'rights',
      severity: 'warning',
      title: `${rightsAttention.length} asset(s) require contextual rights review (${project?.name ?? workspaceId})`,
      detail:
        'Verify UNKNOWN, DOCUMENTED, RESTRICTED, or EXPIRED licenses per project usage context. Readiness retains final publication authority.',
      assetId: rightsAttention[0].id,
    });
  }

  // 5. Selected asset stale renditions / version updates
  if (selectedAsset) {
    const renditions = resolveRenditions(selectedAsset, dataset);
    const stale = renditions.filter((r) => r.staleForCurrentVersion);
    if (stale.length > 0) {
      insights.push({
        id: 'adv-versions',
        category: 'versions',
        severity: 'info',
        title: `${stale.length} rendition(s) on "${selectedAsset.displayName}" belong to an older version`,
        detail:
          'Historical renditions stay tied to their source version; simulate rendition preparation for the current version rather than reusing stale proxies.',
        assetId: selectedAsset.id,
      });
    }
  }

  // 6. Portability readiness reminder
  insights.push({
    id: 'adv-portability',
    category: 'portability',
    severity: 'info',
    title: 'Project Portability Manifest available for transfer planning',
    detail:
      'Generate a deduplicated JSON manifest identifying required pinned versions, missing/offline files, and redistribution warnings without copying files.',
    actionLabel: 'Build Portability Manifest',
  });

  return insights;
}

const MODULE_ROUTES: Record<DownstreamModule, string> = {
  'Media Intelligence': '/media-intelligence/semantic-search',
  Studio: '/studio',
  Storyboard: '/pre-production/storyboard',
  'Shot List': '/pre-production/shot-list',
  'Research Lab': '/pre-production/research/sources-evidence',
  Transcript: '/pre-production/transcript',
  'Story Intelligence': '/pre-production/story/scenes-topics',
  Script: '/pre-production/script',
  'Series Studio': '/series-studio/builder',
  Blueprint: '/pre-production/production-plan/blueprint',
  Runway: '/pre-production/production-plan/runway',
  Readiness: '/pre-production/production-plan/readiness',
  Channels: '/channels',
};

export function buildCrossModuleHandoff(params: {
  id: ID;
  asset: AssetRecord;
  versionId: ID;
  targetModule: DownstreamModule;
  projectId: ID;
  dataset: LibraryWorkspaceDataset;
}): CrossModuleHandoffPreview {
  const { id, asset, versionId, targetModule, projectId, dataset } = params;
  const project = dataset.projects.find((p) => p.id === projectId);
  const prov = dataset.provenances.find((p) => p.assetId === asset.id);
  const availability = deriveAssetAvailability(asset, dataset, versionId);
  const integrity = deriveIntegrityState(asset, dataset, versionId);
  const rightsEval = evaluateRightsContext(
    getDefaultRightsContext(
      asset.workspaceId,
      projectId,
      asset.id,
      versionId,
      project
        ? {
            intendedUse: project.intendedUse,
            platform: project.platform,
            territory: project.territory,
            commercialUse: project.commercialUse,
          }
        : undefined,
    ),
    dataset.licenses,
    prov,
  );

  const warnings: string[] = [];
  if (availability !== 'online') {
    warnings.push(
      `Availability is "${availability}"; downstream consumer may need relinking or storage reconnect.`,
    );
  }
  if (integrity !== 'verified') {
    warnings.push(
      `Integrity state is "${integrity}"; request simulated verification review before final mastering.`,
    );
  }
  if (rightsEval.status !== 'CLEARED_FOR_USE') {
    warnings.push(
      `Contextual rights status is ${rightsEval.status}: ${rightsEval.reasons[0] ?? 'review required'}.`,
    );
  }
  if (targetModule === 'Studio') {
    warnings.push(
      'Studio reference preview uses explicit version pinning; Library never inserts clips onto a timeline automatically.',
    );
  } else if (targetModule === 'Readiness') {
    warnings.push(
      'Library provides rights, availability, and verification references only; Readiness retains GO/NO-GO authorization.',
    );
  } else if (targetModule === 'Research Lab') {
    warnings.push(
      'Source asset reference does not convert the asset into verified research evidence automatically.',
    );
  } else if (targetModule === 'Channels') {
    warnings.push('Reference preview only; Library does not publish or distribute content.');
  }

  const indexUsage = dataset.usages.find(
    (u) => u.assetId === asset.id && u.module === 'Media Intelligence',
  );
  const indexStaleSignal =
    targetModule === 'Media Intelligence' &&
    Boolean(
      indexUsage &&
      indexUsage.versionBinding.kind === 'pinned' &&
      indexUsage.versionBinding.assetVersionId !== versionId,
    );

  if (indexStaleSignal) {
    warnings.push(
      `Media Intelligence index (${indexUsage?.entityId}) points to ${indexUsage?.versionBinding.kind === 'pinned' ? indexUsage.versionBinding.assetVersionId : 'older revision'}; produces an index-staleness signal only (no background reindexing runs).`,
    );
  }

  return {
    id,
    workspaceId: asset.workspaceId,
    projectId,
    targetModule,
    targetRoute: MODULE_ROUTES[targetModule],
    assetId: asset.id,
    assetDisplayName: asset.displayName,
    assetVersionId: versionId,
    versionBinding:
      targetModule === 'Studio' || targetModule === 'Blueprint' || targetModule === 'Readiness'
        ? { kind: 'pinned', assetVersionId: versionId }
        : { kind: 'follow-current' },
    rightsContextStatus: rightsEval.status,
    availabilityStatus: availability,
    indexStaleSignal: targetModule === 'Media Intelligence' ? indexStaleSignal : undefined,
    warnings,
    dispatched: false,
    uiPreviewOnlyNotice:
      'UI-Only Handoff Preview — No files were duplicated and no downstream module was mutated.',
    generatedAt: '2026-11-24T17:40:00Z',
  };
}
