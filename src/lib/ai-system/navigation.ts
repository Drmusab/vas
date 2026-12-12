export type AiSystemViewId =
  | 'command-center'
  | 'agents'
  | 'skills-tools'
  | 'models'
  | 'providers'
  | 'context-memory'
  | 'governance'
  | 'runs-observability'
  | 'evolution-lab';

export interface AiSystemNavPage {
  id: AiSystemViewId;
  label: string;
  searchLabel: string;
  icon: string;
  href: string;
  subtitle: string;
  description: string;
}

export const AI_SYSTEM_ROOT = '/ai-system';
export const AI_SYSTEM_DEFAULT_HREF = '/ai-system/command-center';

export const aiSystemPages: readonly AiSystemNavPage[] = [
  {
    id: 'command-center',
    label: 'Command Center',
    searchLabel: 'AI System Command Center',
    icon: 'compass',
    href: '/ai-system/command-center',
    subtitle: 'Operational overview',
    description:
      'Operational cockpit for intelligence topology, capability readiness, live simulated runs, control inspection, and budget governance.',
  },
  {
    id: 'agents',
    label: 'Agents',
    searchLabel: 'AI System Agents and Councils',
    icon: 'bot',
    href: '/ai-system/agents',
    subtitle: 'Agent engineering & councils',
    description:
      'Canonical Agent Registry, 12-section Agent DNA inspector, immutable revision drafts, and task-scoped Dynamic Council Composer.',
  },
  {
    id: 'skills-tools',
    label: 'Skills & Tools',
    searchLabel: 'AI System Skills and Tools',
    icon: 'sparkles',
    href: '/ai-system/skills-tools',
    subtitle: 'Canonical capability registry',
    description:
      'Canonical capability catalog integrating the 306-skill audit snapshot, 8-stage certification pipeline, invocation adapter, and dependency graph.',
  },
  {
    id: 'models',
    label: 'Models',
    searchLabel: 'AI System Model Routing',
    icon: 'brain',
    href: '/ai-system/models',
    subtitle: 'Model capabilities & routing',
    description:
      'Provider-neutral synthetic model capability matrix and 8-step eligibility-first Model Routing Simulator.',
  },
  {
    id: 'providers',
    label: 'Providers',
    searchLabel: 'AI System Providers and Runtimes',
    icon: 'network',
    href: '/ai-system/providers',
    subtitle: 'Connections & runtime adapters',
    description:
      'Provider, local runtime, media engine, skill worker, and creative bridge inventory with separate auth, connectivity, and compatibility states.',
  },
  {
    id: 'context-memory',
    label: 'Context & Memory',
    searchLabel: 'AI System Context and Memory',
    icon: 'layers',
    href: '/ai-system/context-memory',
    subtitle: 'Scoped context assembly',
    description:
      'Memory scope policies, version-pinned Context Packet assembly, Context Firewall, prompt-injection scenarios, and Creative Context Digital Twin.',
  },
  {
    id: 'governance',
    label: 'Governance',
    searchLabel: 'AI System Governance and Approvals',
    icon: 'shield',
    href: '/ai-system/governance',
    subtitle: 'Policies & approvals',
    description:
      'Default-deny Permission Evaluator, Policy Simulator, Human Approval Queue, single-use Execution Grants, Domain Command Gateway, and Budget Governor.',
  },
  {
    id: 'runs-observability',
    label: 'Runs & Observability',
    searchLabel: 'AI System Flight Recorder and Runs',
    icon: 'chart',
    href: '/ai-system/runs-observability',
    subtitle: 'Execution & trace intelligence',
    description:
      'AI Flight Recorder with Run Explorer, parallel-aware Trace Waterfall, Safe Run Replay, cancellation reconciliation, and artifact provenance.',
  },
  {
    id: 'evolution-lab',
    label: 'Evolution Lab',
    searchLabel: 'AI System Evolution Lab',
    icon: 'flask',
    href: '/ai-system/evolution-lab',
    subtitle: 'Evaluations & governed releases',
    description:
      'Technical evaluation suites, baseline vs candidate regression gates, Agent Behavior Diff, Shadow Mode, quarantine, and rollback validation.',
  },
] as const;

export function aiSystemPageForPath(pathname: string): AiSystemNavPage | undefined {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (normalized === AI_SYSTEM_ROOT) {
    return aiSystemPages[0];
  }
  return aiSystemPages.find((p) => p.href === normalized);
}
