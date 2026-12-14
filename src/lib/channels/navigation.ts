export type ChannelsViewId =
  | 'overview'
  | 'connected-channels'
  | 'distribution'
  | 'publishing'
  | 'audience'
  | 'competitors'
  | 'operations';

export interface ChannelsNavPage {
  readonly id: ChannelsViewId;
  readonly label: string;
  readonly searchLabel: string;
  readonly icon: string;
  readonly href: string;
  readonly subtitle: string;
  readonly description: string;
}

export const CHANNELS_ROOT = '/channels';
export const CHANNELS_DEFAULT_HREF = '/channels/overview';

export const channelsPages: readonly ChannelsNavPage[] = [
  {
    id: 'overview',
    label: 'Overview',
    searchLabel: 'Channels Overview Command Center',
    icon: 'compass',
    href: '/channels/overview',
    subtitle: 'Multi-channel operations command center',
    description:
      'Explainable channel portfolio status, story-to-channel Distribution Flight Deck, publishing queue preview, non-compensatory preflight summary, and unified attention queue.',
  },
  {
    id: 'connected-channels',
    label: 'Connected Channels',
    searchLabel: 'Channels Connected Accounts and Capabilities',
    icon: 'network',
    href: '/channels/connected-channels',
    subtitle: 'Account topology & capability intelligence',
    description:
      'Separated Platform, Account, Channel, Connection, and 8-operation Capability Matrix with freshness derivation, drift detection, and credential-free recovery previews.',
  },
  {
    id: 'distribution',
    label: 'Distribution',
    searchLabel: 'Channels Story-to-Channel Distribution Flight Deck',
    icon: 'workflow',
    href: '/channels/distribution',
    subtitle: 'Story-to-channel flight deck',
    description:
      'Version-pinned distribution plans, Variant Matrix, derived Distribution Genome, Coverage Map, illustrative Platform Previews, Message Integrity Checker, and Release Blast Radius.',
  },
  {
    id: 'publishing',
    label: 'Publishing',
    searchLabel: 'Channels Release Engineering and Publishing',
    icon: 'send',
    href: '/channels/publishing',
    subtitle: 'Human-governed release engineering',
    description:
      'Immutable finalized release packages, deterministic Release Fingerprints, 15 non-compensatory preflight gates, Calendar reference binding, Manual Publishing Passport, and 5-dimension Publication Registry.',
  },
  {
    id: 'audience',
    label: 'Audience',
    searchLabel: 'Channels Community Operations and Native Metrics',
    icon: 'users',
    href: '/channels/audience',
    subtitle: 'Community operations & native data gateway',
    description:
      'Platform-native metric snapshots with denominator-explicit comparability checks, Community Attention Queue, Audience Question Router, and human-reviewed response drafts.',
  },
  {
    id: 'competitors',
    label: 'Competitors',
    searchLabel: 'Channels Competitive Intelligence Observatory',
    icon: 'target',
    href: '/channels/competitors',
    subtitle: 'Evidence-linked competitive observatory',
    description:
      'Canonical VAS Competitor Registry, dated public observation ledger, explainable editorial positioning matrix, and cross-module handoff previews without fabricated private metrics.',
  },
  {
    id: 'operations',
    label: 'Operations',
    searchLabel: 'Channels Reliability and Reconciliation Operations',
    icon: 'shield',
    href: '/channels/operations',
    subtitle: 'Channel reliability & reconciliation workbench',
    description:
      '15-category operational incident queue, unknown-outcome safe retry guard, Reconciliation Workbench, partial multi-platform recovery, three-way Native vs. VAS Drift, and Runs/Evolution Lab bridges.',
  },
] as const;

export function channelsPageForPath(pathname: string): ChannelsNavPage | undefined {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (normalized === CHANNELS_ROOT) {
    return channelsPages[0];
  }
  return channelsPages.find((p) => p.href === normalized);
}
