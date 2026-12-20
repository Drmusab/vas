import type {
  ChannelsFixtureDataset as Dataset,
  DistributionIntentPayload as Intent,
  VariantMetadataSnapshot,
} from '../domain.ts';
import { resolvePrerequisiteState } from '../distribution-v29-engine.ts';
import { compile, demoWorkspace, revision } from './contract.ts';
import {
  createRelease,
  deliver,
  localWindow,
  observe,
  seedAttempt,
  type Release,
} from './repository.ts';

// The first open of either workbench attaches the same verified publication history.
export async function ensurePublishingDemo(
  d: Dataset,
  items: Release[],
  ws: string,
  current: () => boolean,
) {
  const loaded = () => items.some((x) => x.simulation && x.head.payload.workspace === ws);
  if (ws !== demoWorkspace || loaded()) return;
  const data = await prepareDemo(d);
  if (current() && !loaded()) {
    initializeHistory(d, data);
    items.push(...data);
  }
}
const seeds = [
  ['DB-001', 'YouTube Master'],
  ['DB-002', 'YouTube Shorts'],
  ['DB-003', 'Instagram Reel'],
  ['DB-004', 'TikTok'],
  ['DB-006', 'X Thread'],
  ['DB-007', 'LinkedIn'],
  ['DB-008', 'Substack'],
];
// Historical training inputs use their own occurrences. Never write fixture approvals back into Distribution.
export async function prepareDemo(d: Dataset) {
  const v = d.v29Distribution,
    plan = v.plans.find((x) => x.revisionId === 'DST-024@v2');
  if (!plan) return [];
  return Promise.all(
    seeds.map(async ([ref, name], j) => {
      const b = v.bindings.find((x) => x.id === ref && x.workspaceId === demoWorkspace);
      const variant = v.contentFamilyVariants.find(
        (x) => x.revisionId === b?.contentVariantRevisionRef,
      );
      if (!b || !variant || !b.metadataRevisionRef || b.intendedDeliveryMode === 'undecided')
        throw Error('Incomplete rehearsal · ' + ref);
      const id = 'RP-00' + (j + 1);
      const i: Intent = {
        id: 'DEMO-' + b.revisionId,
        workspaceId: demoWorkspace,
        distributionPlanRevisionRef: plan.revisionId,
        destinationBindingRevisionRef: b.revisionId,
        sourceRevisionRefs: b.sourceRevisionRefs,
        contentVariantRevisionRef: b.contentVariantRevisionRef,
        assetRevisionRefs: b.assetRevisionRefs,
        metadataRevisionRef: b.metadataRevisionRef,
        destinationChannelRef: b.destinationChannelRef,
        platformFormatRef: b.platformFormatRef,
        locale: b.locale,
        marketRef: b.marketRef,
        objectiveRefs: b.objectiveRefs,
        communicationPurpose: b.primaryPurpose,
        waveRef: b.waveRef,
        deliveryModePreference: b.intendedDeliveryMode,
        connectionRouteRef: b.connectionRouteRef,
        capabilitySnapshotRef: b.capabilitySnapshotRef,
        requirementsRevisionRef: b.requirementsRevisionRef,
        dependencyRefs: b.dependencyRefs,
        pendingPrerequisiteRefs: resolvePrerequisiteState({
          binding: b,
          dependencies: v.dependencies,
          publications: d.publicationRecords,
        }).pendingMandatoryDependencyIds,
        calendarRequestRef: v.waves.find((w) => w.id === b.waveRef)?.calendarRequestRef ?? null,
        reviewEvidenceRefs: b.reviewEvidenceRefs,
        integrityEvidenceRefs: b.integrityResultRefs,
        rightsEvidenceRefs: variant.rightsEvidenceRefs,
        validationResultRefs: ['Historical simulation · ' + id],
        readiness: 'conditional-planning-ready',
        grantsPublishingAuthority: false,
        immutableFrozen: true,
        createdAt: d.evaluationClockIso,
        isSimulated: true,
      };
      const meta: VariantMetadataSnapshot = d.metadataSnapshots.find(
        (x) => x.id === i.metadataRevisionRef,
      ) ?? {
        id: b.metadataRevisionRef,
        revisionId: 'unavailable',
        workspaceId: demoWorkspace,
        title: variant.title,
        caption: '',
        description: 'Missing pinned metadata',
        hashtags: [],
        ctaText: '',
        ctaUrl: null,
        coverAssetRevisionRef: null,
        includedClaimIds: [],
        includedQualifications: [],
        includedDisclaimers: [],
        accessibilityCaptionsReady: false,
        visibility: 'public',
      };
      const p = compile(
        d,
        i,
        'DEMO/' + b.occurrenceRef,
        meta,
        localWindow(d, i.deliveryModePreference),
      );
      const item = createRelease(
        id,
        'REL-024',
        name,
        await revision(id, p, null, d.evaluationClockIso),
        true,
      );
      if (id !== 'RP-003') {
        item.locked = true;
        item.history.push(item.head);
      }
      return item;
    }),
  );
}
export function initializeHistory(d: Dataset, items: Release[]) {
  for (const item of items) {
    if (['RP-003', 'RP-005'].includes(item.id)) continue;
    seedAttempt(d, item);
    if (item.id === 'RP-007') deliver(d, item, demoWorkspace, 'unknown');
    if (item.head.payload.route === 'direct') {
      for (const step of ['uploading', 'upload complete', 'processing'] as const)
        deliver(d, item, demoWorkspace, step);
    }
    if (item.id === 'RP-006')
      deliver(d, item, demoWorkspace, 'attested', {
        values: {
          destination: item.head.payload.intent.destinationChannelRef,
          visibility: 'public',
          publishedAt: d.evaluationClockIso,
        },
        support: 'DEMO-USER-LI',
      });
    if (['RP-002', 'RP-006'].includes(item.id)) observe(d, item, demoWorkspace);
  }
}
