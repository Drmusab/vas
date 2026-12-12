import type {
  DependencyStatus,
  ID,
  ResolvedDependency,
  TemplateWorkspaceDataset,
} from './models.ts';

export function detectDependencyCycles(
  rootVersionId: ID,
  dataset: TemplateWorkspaceDataset,
): { hasCycle: boolean; cyclePath: ID[] } {
  const visited = new Set<ID>();
  const stack: ID[] = [];
  const onStack = new Set<ID>();

  function dfs(versionId: ID): ID[] | null {
    visited.add(versionId);
    stack.push(versionId);
    onStack.add(versionId);

    const deps = dataset.dependencies.filter((d) => d.templateVersionId === versionId);
    for (const dep of deps) {
      if (dep.requirement.kind !== 'nested-template') continue;
      const nextVerId = dep.requirement.versionId;
      if (onStack.has(nextVerId)) {
        const idx = stack.indexOf(nextVerId);
        return [...stack.slice(idx), nextVerId];
      }
      if (!visited.has(nextVerId)) {
        const found = dfs(nextVerId);
        if (found) return found;
      }
    }

    stack.pop();
    onStack.delete(versionId);
    return null;
  }

  const cycle = dfs(rootVersionId);
  return { hasCycle: Boolean(cycle), cyclePath: cycle ?? [] };
}

export function resolveDependencyGraph(
  versionId: ID,
  dataset: TemplateWorkspaceDataset,
): {
  items: ResolvedDependency[];
  cycle: { hasCycle: boolean; cyclePath: ID[] };
  missingRequiredCount: number;
  missingFontCount: number;
  missingPluginCount: number;
  assetIssueCount: number;
} {
  const cycle = detectDependencyCycles(versionId, dataset);
  const version = dataset.versions.find((v) => v.id === versionId);
  const workspaceId = version
    ? dataset.definitions.find((d) => d.id === version.templateId)?.workspaceId
    : undefined;
  const directDeps = dataset.dependencies.filter((d) => d.templateVersionId === versionId);
  const inv = dataset.inventory;

  const items: ResolvedDependency[] = directDeps.map((dep) => {
    const req = dep.requirement;
    let status: DependencyStatus = 'not-verified';
    let reason = 'Status not verified in local fixture inventory.';
    let inCycle = false;

    if (req.kind === 'font') {
      const font = inv.availableFonts[req.fontRef];
      if (!font) {
        status = 'missing';
        reason = `Font "${req.displayName}" (${req.fontRef}) is missing from fixture inventory (no OS font installation occurs).`;
      } else if (!font.licensed) {
        status = 'restricted';
        reason = `Font "${req.displayName}" is present in fixtures but lacks redistribution/commercial license clearance.`;
      } else if (req.expectedVersion && font.version !== req.expectedVersion) {
        status = 'incompatible';
        reason = `Font "${req.displayName}" expects v${req.expectedVersion} (fixture has v${font.version}).`;
      } else {
        status = 'available';
        reason = `Font "${req.displayName}" v${font.version} available in fixture inventory.`;
      }
    } else if (req.kind === 'plugin') {
      const plugin = inv.availablePlugins[req.pluginId];
      if (!plugin) {
        status = 'missing';
        reason = `Plugin "${req.displayName}" (${req.pluginId}) is unavailable in fixture inventory.`;
      } else if (req.versionRequirement && plugin.version !== req.versionRequirement) {
        status = 'incompatible';
        reason = `Plugin "${req.displayName}" requires ${req.versionRequirement}, fixture has ${plugin.version}.`;
      } else {
        status = 'available';
        reason = `Plugin "${req.displayName}" v${plugin.version} registered in fixture inventory.`;
      }
    } else if (req.kind === 'asset') {
      const asset = inv.libraryAssets.find(
        (a) =>
          a.assetId === req.assetRef.assetId && a.assetVersionId === req.assetRef.assetVersionId,
      );
      if (!asset) {
        status = 'missing';
        reason = `Library asset "${req.displayName}" (${req.assetRef.assetId}@${req.assetRef.assetVersionId}) could not be resolved.`;
      } else if (workspaceId && asset.workspaceId !== workspaceId) {
        status = 'restricted';
        reason = `Library asset "${asset.displayName}" belongs to foreign workspace "${asset.workspaceId}".`;
      } else if (asset.availability === 'missing') {
        status = 'missing';
        reason = `Library asset "${asset.displayName}" is missing in Library.`;
      } else if (asset.availability === 'offline') {
        status = 'offline';
        reason = `Library asset "${asset.displayName}" is offline in Library storage.`;
      } else if (asset.rightsStatus === 'restricted' || asset.rightsStatus === 'expired') {
        status = 'restricted';
        reason = `Library asset "${asset.displayName}" has "${asset.rightsStatus}" rights status.`;
      } else {
        status = 'available';
        reason = `Library asset "${asset.displayName}" (${asset.assetVersionId}) online and resolved.`;
      }
    } else if (req.kind === 'runtime') {
      const rt = inv.supportedRuntimes[req.engine];
      if (!rt || !rt.available) {
        status = 'incompatible';
        reason = `Runtime "${req.displayName}" (${req.engine}) is unavailable in this frontend-only build.`;
      } else if (!rt.verified) {
        status = 'not-verified';
        reason = `Runtime "${req.displayName}" is mock/unverified in local fixtures.`;
      } else {
        status = 'available';
        reason = `Fixture runtime "${req.displayName}" (${rt.version ?? 'mock'}) declared available.`;
      }
    } else if (req.kind === 'nested-template') {
      const nestedVer = dataset.versions.find(
        (v) => v.id === req.versionId && v.templateId === req.templateId,
      );
      if (cycle.hasCycle && cycle.cyclePath.includes(req.versionId)) {
        status = 'incompatible';
        inCycle = true;
        reason = `Cyclic nested-template dependency detected: ${cycle.cyclePath.join(' → ')}.`;
      } else if (!nestedVer) {
        status = 'missing';
        reason = `Nested template "${req.displayName}" (${req.templateId}@${req.versionId}) is missing.`;
      } else if (nestedVer.lifecycle === 'deprecated' || nestedVer.lifecycle === 'archived') {
        status = 'restricted';
        reason = `Nested template "${req.displayName}" (${nestedVer.versionLabel}) is ${nestedVer.lifecycle}.`;
      } else {
        status = 'available';
        reason = `Nested template "${req.displayName}" (${nestedVer.versionLabel}) resolved.`;
      }
    } else if (req.kind === 'brand-policy') {
      const policy = dataset.brandPolicies.find(
        (p) => p.id === req.policyRef.entityId && p.revisionId === req.policyRef.revisionId,
      );
      if (!policy || policy.status === 'missing') {
        status = 'missing';
        reason = `Brand Policy "${req.displayName}" (${req.policyRef.entityId}@${req.policyRef.revisionId}) is missing.`;
      } else if (policy.status === 'stale') {
        status = 'incompatible';
        reason = `Brand Policy "${policy.name}" revision ${policy.revisionId} is stale.`;
      } else {
        status = 'available';
        reason = `Brand Policy "${policy.name}" (${policy.revisionId}) active.`;
      }
    } else if (req.kind === 'capability') {
      if (inv.availableCapabilities.includes(req.capabilityId)) {
        status = 'available';
        reason = `Capability "${req.displayName}" available in fixture profile.`;
      } else {
        status = 'missing';
        reason = `Required capability "${req.displayName}" is unavailable.`;
      }
    }

    return { dependency: dep, status, reason, inCycle };
  });

  const missingRequiredCount = items.filter(
    (i) => i.dependency.required && i.status !== 'available',
  ).length;
  const missingFontCount = items.filter(
    (i) => i.dependency.requirement.kind === 'font' && i.status !== 'available',
  ).length;
  const missingPluginCount = items.filter(
    (i) => i.dependency.requirement.kind === 'plugin' && i.status !== 'available',
  ).length;
  const assetIssueCount = items.filter(
    (i) => i.dependency.requirement.kind === 'asset' && i.status !== 'available',
  ).length;

  return {
    items,
    cycle,
    missingRequiredCount,
    missingFontCount,
    missingPluginCount,
    assetIssueCount,
  };
}
