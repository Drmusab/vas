import { researchSkills } from '../research/registry.generated.ts';
import { type Method, type Shot, type Source, type RefKind, fields } from './models.ts';
const descriptors = [
  ['visual-storyboard', 'Compose a wide frame before introducing detail.'],
  ['visual-explanation-planner', 'Show the comparison in two labeled steps.'],
  ['story-to-visual-timeline', 'Hold the visual through the qualifying line.'],
  ['story-asset-manifest', 'Request a labeled reference and an editable source file.'],
  ['auto-b-roll-scraper-skill', 'Draft a location B-roll acquisition brief for editorial review.'],
  ['scene-prompt-packager-skill', 'Describe subject, setting and framing for the concept package.'],
  ['visual-evidence-planner', 'Reserve space beside the visual for its source and qualification.'],
  ['video-editor-handoff-skill', 'Include transition intent and caption-safe framing.'],
  ['editing-notes-skill', 'Hold the reaction until the speaker completes the thought.'],
  [
    'edit-effort-budgeter-skill',
    'Ask the production lead for an effort estimate after reviewing the inputs.',
  ],
  ['visual-style-bible-skill', 'Check palette and line weight against the series reference.'],
  [
    'character-consistency-spec-skill',
    'Compare wardrobe, framing and screen position with the preceding shot.',
  ],
] as const;
export const adapters = descriptors.map(([name, text]) => {
  const skill = researchSkills.find(
    (s) => s.name === name || s.id === name || s.id === name + '-skill',
  );
  return {
    id: skill?.id ?? name,
    name,
    text,
    status: skill?.registryStatus ?? 'Missing',
    registered: !!skill,
  };
});
export function skillProposal(shot: Shot, id: string) {
  const descriptor = adapters.find((d) => d.id === id && d.registered);
  if (!descriptor) throw Error('Select a registered descriptor.');
  return {
    id,
    shot: shot.id,
    revision: shot.revision,
    field: fields[shot.spec.kind][0],
    text: descriptor.text,
  };
}
export type Intent = {
  id: string;
  revision: string;
  scene: string;
  title: string;
  intent: string;
  ms: number;
  asset: string;
  approved: boolean;
  anchors: Shot['anchors'];
  origin?: Shot['origin'];
  method?: Method;
};
function obj(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v))
    throw Error('Expected a Storyboard handoff record.');
  return v as Record<string, unknown>;
}
function str(v: unknown) {
  if (typeof v !== 'string' || !v.trim())
    throw Error('A required identity or text field is missing.');
  return v.trim();
}
export function importIntents(
  data: unknown,
  scenes: { id: string; upstream: string }[],
  documentId: string,
  sources: Source[],
): Intent[] {
  const pack = obj(data);
  if (
    pack.destination !== 'Shot List' ||
    !Array.isArray(pack.rows) ||
    !pack.rows.length ||
    pack.rows.length > 1000
  )
    throw Error('Choose a Storyboard Shot List JSON handoff with 1–1,000 frames.');
  if (
    (pack.schemaVersion !== undefined && pack.schemaVersion !== 1) ||
    (pack.workspace !== undefined && pack.workspace !== 'VAS') ||
    (pack.project !== undefined && pack.project + '-plan' !== documentId) ||
    (pack.schemaVersion === 1 && (!pack.workspace || !pack.project)) ||
    pack.documentId !== documentId
  )
    throw Error('This handoff belongs to a different Storyboard project.');
  const revisionId = str(pack.storyboardRevision);
  const handoffId = str(pack.id);
  const warnings = pack.warnings === undefined ? [] : pack.warnings;
  if (!Array.isArray(warnings)) throw Error('Invalid Storyboard warnings.');
  const ids = new Set<string>();
  return pack.rows.map((raw) => {
    const row = obj(raw),
      id = str(row.panelId),
      revision = str(row.panelRevision);
    if (ids.has(id)) throw Error('Duplicate frame in the manifest.');
    ids.add(id);
    const scene = scenes.find((s) => s.upstream === row.sequenceId);
    if (!scene) throw Error('No matching editorial sequence for ' + id + '.');
    const ms = row.plannedMs;
    if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 250 || ms > 3600000)
      throw Error('Invalid frame duration.');
    if (!Array.isArray(row.anchors)) throw Error('Script anchors are missing.');
    const blocks = row.anchors.map((raw) => obj(obj(raw).source));
    const anchors: Shot['anchors'] = blocks.map((a) => {
      return { id: str(a.id), kind: 'Script', version: str(a.revision), label: str(a.text) };
    });
    function addReferences(kind: RefKind, values: unknown) {
      if (values === undefined) return;
      if (!Array.isArray(values)) throw Error('Invalid linked ' + kind + ' references.');
      for (const value of values) {
        const refId = str(value);
        if (anchors.some((a) => a.id === refId && a.kind === kind)) continue;
        const source = sources.find((s) => s.id === refId && s.kind === kind);
        anchors.push({
          kind,
          id: refId,
          version: source?.version ?? 'Unresolved',
          label: source?.label ?? refId,
        });
      }
    }
    for (const block of blocks) addReferences('Claim', block.claims);
    addReferences('Beat', row.beats);
    addReferences('Moment', row.keyMoments);
    return {
      id,
      revision,
      scene: scene.id,
      title: str(row.title),
      intent: str(row.intent),
      ms,
      asset: row.reference ? str(obj(row.reference).id) : '',
      approved: false,
      anchors,
      origin: {
        documentId,
        revision: revisionId,
        handoffId,
        warnings: warnings
          .map(obj)
          .filter((w) => w.panel === id)
          .map((w) => str(w.message)),
      },
    };
  });
}
