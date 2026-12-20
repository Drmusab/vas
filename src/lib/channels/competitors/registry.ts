import { freeze } from '../../script/models.ts';
import { canonical, diff, utc } from '../publishing/contract.ts';
import {
  hour,
  roles,
  known,
  profiles,
  type Data,
  type Desk,
  type Fields,
  type Observation,
  type Profile,
  type Role,
  type Tracking,
  type Action,
  type Permission,
  type Filter,
} from './domain.ts';
import type { CompetitorProfile, CompetitorTaxonomyTag } from '../domain.ts';

export function lock<T>(x: T): T {
  return freeze(JSON.parse(canonical(x)));
}
const tags: Record<Role, CompetitorTaxonomyTag> = {
  Direct: 'direct-competitor',
  Adjacent: 'adjacent-creator',
  Aspirational: 'aspirational-benchmark',
  Emerging: 'emerging-competitor',
  Format: 'format-competitor',
  Substitute: 'audience-competitor',
};
export const normalize = (x: string) => x.trim().toLowerCase().replace(':@', ':');
export const channels = (f: Fields) => [
  ...new Set(
    f.channel
      .split(',')
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean),
  ),
];
export function resolveCompetitorIdentity(d: Data, ws: string, refs: string[], except = '') {
  const keys = refs.map(normalize);
  return d.competitors.find(
    (x) =>
      x.workspaceId === ws &&
      x.id !== except &&
      x.publicPlatformRefs.some((r) => keys.includes(normalize(r))),
  );
}
export function fields(p?: Profile): Fields {
  return {
    name: p?.displayName ?? '',
    channel: p?.publicPlatformRefs.join(', ') ?? '',
    primary: p?.tracking.primary ?? 'Direct',
    roles: p ? [...p.tracking.roles] : [],
    niche: p?.relevantDomains.join(', ') ?? '',
    locale: p?.tracking.locale ?? 'EN · US',
    position: p?.editorialPositioning ?? '',
    cadence: p?.observedCadenceLabel ?? 'Unknown',
    formats: p?.observedFormats.join(', ') ?? 'Unknown',
  };
}
export function validateCompetitorProfile(d: Data, c: Desk, f: Fields, except = '') {
  const refs = channels(f);
  if (
    !f.name.trim() ||
    !f.niche.trim() ||
    !f.locale.trim() ||
    !f.position.trim() ||
    !known(roles, f.primary) ||
    f.roles.some((r) => !known(roles, r))
  )
    return 'Complete the name, niche, locale, positioning and primary relationship.';
  if (
    !refs.length ||
    refs.some((r) => !/^([a-z][a-z0-9-]+):@?[\w.-]+$/.test(r)) ||
    new Set(refs.map(normalize)).size !== refs.length
  )
    return 'Use distinct platform:handle references, separated by commas.';
  const dup = resolveCompetitorIdentity(d, c.ws, refs, except);
  if (dup) return 'Identity already registered · ' + dup.displayName;
  if (
    d.destinations.some(
      (x) =>
        x.workspaceAccessRefs.includes(c.ws) &&
        refs.some((r) => normalize(r) === normalize(x.platformRef + ':' + x.handleLabel)),
    )
  )
    return 'Owned destination · use Connected Channels.';
  if (except && c.observations.some((o) => o.owner === except && !refs.includes(o.channel)))
    return 'Preserve channel references with existing observations.';
  return '';
}
export function makeProfile(
  ws: string,
  id: string,
  f: Fields,
  at: string,
  previous?: CompetitorProfile,
  tracking?: Tracking,
): Profile {
  const all = [...new Set([f.primary, ...f.roles])];
  return {
    topicProximity: 'medium',
    formatSimilarity: 'medium',
    reviewStatus: 'unreviewed',
    reasonForObservation: 'Competitive review',
    contentDepthClassification: 'Qualitative',
    visualPresentationNotes: 'No media captured',
    origin: 'synthetic-fixture',
    ...previous,
    id,
    workspaceId: ws,
    displayName: f.name.trim(),
    taxonomyTags: [
      ...new Set([
        ...all.map((x) => tags[x]),
        ...(previous?.taxonomyTags.filter((x) => x === 'topic-competitor') ?? []),
      ]),
    ],
    publicPlatformRefs: channels(f),
    relevantDomains: f.niche
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean),
    observedFormats: f.formats.split(',').map((x) => x.trim()),
    observedCadenceLabel: f.cadence,
    editorialPositioning: f.position.trim(),
    tracking: {
      created: at,
      lists: [],
      state: 'Tracked',
      policy: 'PUBLIC-DEMO',
      scope: 'Public metadata and observed counts',
      ...tracking,
      primary: f.primary,
      roles: all,
      locale: f.locale.trim(),
      revision: (tracking?.revision ?? 0) + 1,
      updated: at,
    },
  };
}
export function storeProfile(
  d: Data,
  c: Desk,
  f: Fields,
  id = '',
  patch: Partial<Pick<Tracking, 'state' | 'lists'>> = {},
) {
  const prev = profiles(d, c.ws).find((x) => x.id === id);
  if (id && !prev) return 'Profile unavailable in this workspace.';
  const error = validateCompetitorProfile(d, c, f, id);
  if (error) return error;
  const next = makeProfile(
    c.ws,
    id || 'COMP-' + c.ws + '-' + (profiles(d, c.ws).length + 1),
    f,
    c.now,
    prev,
    prev ? { ...prev.tracking, ...patch } : undefined,
  );
  if (prev) c.profiles.push(lock(prev));
  d.competitors = [
    ...d.competitors.filter((x) => x.workspaceId !== c.ws || x.id !== next.id),
    next,
  ];
  c.selected = next.id;
  return '';
}
export function calculateCompetitorRevisionDiff(a: Profile, b: Profile) {
  return diff(a, b);
}
export function filterProfiles(d: Data, c: Desk, f: Filter = c.filters) {
  const q = f.query.trim().toLowerCase();
  return profiles(d, c.ws).filter(
    (x) =>
      (!f.status || x.tracking.state === f.status) &&
      (!f.role || x.tracking.roles.some((r) => r === f.role)) &&
      (!f.niche || x.relevantDomains.includes(f.niche)) &&
      (!f.locale || f.locale === x.tracking.locale) &&
      (!f.list || x.tracking.lists.includes(f.list)) &&
      (!f.platform || x.publicPlatformRefs.some((r) => r.startsWith(f.platform + ':'))) &&
      (!q ||
        [
          x.id,
          x.displayName,
          ...x.publicPlatformRefs,
          x.editorialPositioning,
          ...x.relevantDomains,
          ...x.tracking.roles,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q) ||
        c.observations.some(
          (o) =>
            o.owner === x.id &&
            can(c, o, 'display') &&
            [o.id, o.title, o.topic, o.hook, o.ref].join(' ').toLowerCase().includes(q),
        )),
  );
}
export function evaluateSourcePolicy(c: Desk, o: Observation, action: Action): Permission {
  if (o.ws !== c.ws || !Number.isFinite(utc(c.now))) return 'restricted';
  const p = c.policies.find((x) => x.ws === c.ws && x.id === o.policy);
  if (!p) return 'unknown';
  if ([o.expires, p.expires].some((x) => x !== null && !(utc(x) > utc(c.now)))) return 'restricted';
  for (const key of ['acquire', 'retain', action] as const)
    if (p.permissions[key] !== 'permitted') return p.permissions[key] ?? 'unknown';
  return 'permitted';
}
export const can = (c: Desk, o: Observation, action: Action) =>
  evaluateSourcePolicy(c, o, action) === 'permitted';
export const inWindow = (c: Desk, o: Observation, f: Filter) =>
  o.ws === c.ws &&
  utc(o.observed) <= utc(c.now) &&
  utc(o.observed) >= utc(c.now) - f.days * 24 * hour &&
  (!f.platform || f.platform === o.platform) &&
  (!f.locale || f.locale === o.locale);
export function validateObservationScope(c: Desk, o: Observation) {
  return (
    o.ws === c.ws &&
    !!o.ref &&
    !!o.owner &&
    !!o.id &&
    !!o.source &&
    o.ref.startsWith(o.channel + '/') &&
    o.channel.startsWith(o.platform + ':') &&
    utc(o.published) <= utc(o.observed) &&
    utc(o.observed) <= utc(o.retrieved) &&
    utc(o.retrieved) <= utc(c.now) &&
    o.age * hour === utc(o.observed) - utc(o.published)
  );
}
