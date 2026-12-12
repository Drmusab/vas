<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const memoryTypeRows = [
    ['Run Memory', 'Current execution state and intermediate staging references (ephemeral)'],
    ['Session Memory', 'Authorized session interaction context with TTL'],
    ['Project Context', 'Version-pinned references to Script, Storyboard, Shot List, and Story'],
    ['Workspace Context', 'Scoped strategic objectives, policies, and location constraints'],
    [
      'Reviewed Knowledge',
      'Version-pinned Knowledge Context Packets owned by Analyze → Learning V19',
    ],
    ['Research Knowledge', 'Verified source and claim packets owned by Research Lab'],
    ['Capability Context', 'Progressively loaded skill instructions and required schemas only'],
  ] as const;
</script>

<div class="space-y-3">
  <!-- 1. Context Assembly & Task-Sized Context Budget (Section 19 — Not 128K Default!) -->
  <section class="ais-panel" aria-label="Context Assembly and Task-Sized Budget">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="layers" size={16} />
          <span>Version-Pinned Context Packet & Task-Sized Context Budget</span>
        </div>
        <p class="ais-panel-subtitle">
          Loads only authorized, revision-verified material required for the task — never a 128K
          default dump and never duplicating Learning V19 or Research Vaults.
        </p>
      </div>
      <span class="ais-badge ais-badge-cap">
        Packet: {store.assembledContextPacket.id} ·
        {store.assembledContextPacket.estimatedInputTokens ?? 0} /
        {store.assembledContextPacket.budgetAllocation.maxTaskInputBudgetTokens.toLocaleString()} est.
        input tok
      </span>
    </div>

    <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-5 text-xs">
      <div class="ais-panel-elevated">
        <div class="text-slate-400">Trusted Instructions</div>
        <strong class="text-slate-100"
          >{store.assembledContextPacket.budgetAllocation.trustedInstructionsTokens} tok</strong
        >
      </div>
      <div class="ais-panel-elevated">
        <div class="text-slate-400">Pinned Project Refs</div>
        <strong class="text-slate-100"
          >{store.assembledContextPacket.items
            .filter((i) => i.category === 'project-context')
            .reduce((s, i) => s + (i.estimatedTokens ?? 0), 0)} tok</strong
        >
      </div>
      <div class="ais-panel-elevated">
        <div class="text-slate-400">Learning V19 Packet</div>
        <strong class="text-[#2dd4bf]"
          >{store.assembledContextPacket.learningPacketRefs
            .map((r) => `${r.entityId}@${r.revisionId}`)
            .join(', ') || 'None (Isolated)'}</strong
        >
      </div>
      <div class="ais-panel-elevated">
        <div class="text-slate-400">Reserved Output</div>
        <strong class="text-sky-300">{store.assembledContextPacket.reservedOutputTokens} tok</strong
        >
      </div>
      <div class="ais-panel-elevated">
        <div class="text-slate-400">Filtered / Omitted</div>
        <strong class="text-amber-300"
          >{store.assembledContextPacket.omittedItemCount} item(s) blocked/stale</strong
        >
      </div>
    </div>
  </section>

  <!-- 2. Context Firewall Decisions & Trust Classification (Section 20, Fixtures H, I, V) -->
  <section class="ais-panel" aria-label="Context Firewall Decisions">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="shield" size={16} />
          <span>Context Firewall Policy Inspector (Fixtures H, I, V)</span>
        </div>
        <p class="ais-panel-subtitle">
          Imported transcripts, comments, and tool outputs are classified strictly as data (never
          privileged instructions). Foreign-workspace exclusion reasons never leak unauthorized
          metadata.
        </p>
      </div>
      <span class="ais-badge ais-badge-muted">Policy simulation · Frontend demonstration</span>
    </div>

    <div class="ais-table-wrap">
      <table class="ais-table">
        <thead>
          <tr>
            <th>Item ID</th>
            <th>Source Module</th>
            <th>Trust Classification</th>
            <th>Privileged Instruction?</th>
            <th>Firewall Decision</th>
            <th>Tokens</th>
            <th>Safe Policy Explanation</th>
          </tr>
        </thead>
        <tbody>
          {#each store.assembledContextPacket.firewallEvaluations as ev, idx (`${ev.itemId}-${idx}`)}
            <tr>
              <td class="font-mono text-xs text-sky-300">{ev.itemId}</td>
              <td>{ev.sourceModule}</td>
              <td><span class="ais-badge ais-badge-muted">{ev.trustClass}</span></td>
              <td><span class="ais-badge ais-badge-cap">false (Data only)</span></td>
              <td>
                <span
                  class="ais-badge {ev.decision === 'included'
                    ? 'ais-badge-verified'
                    : ev.decision === 'blocked' || ev.decision === 'stale-revision'
                      ? 'ais-badge-blocked'
                      : 'ais-badge-approval'}"
                >
                  {ev.decision}
                </span>
              </td>
              <td>{ev.estimatedTokensIncluded}</td>
              <td class="text-xs text-slate-300">{ev.safeReason}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <!-- 3. Prompt-Injection Scenarios & Memory Scope Policies -->
  <div class="grid gap-3 xl:grid-cols-2">
    <section class="ais-panel" aria-label="Prompt Injection Guard Scenarios">
      <div class="ais-panel-header">
        <div class="ais-panel-title">
          <Icon name="warning" size={16} />
          <span>Prompt-Injection & Escalation Scenarios (Gateway Enforcement)</span>
        </div>
        <span class="ais-badge ais-badge-blocked">Decisive Control: Permission Gateway</span>
      </div>

      <div class="space-y-2 text-xs">
        {#each store.promptInjectionScenarios as sc (sc.id)}
          <div class="ais-panel-elevated">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="text-slate-100">{sc.title}</strong>
              <span class="ais-badge ais-badge-blocked">{sc.gatewayOutcome}</span>
            </div>
            <p class="mt-1 font-mono text-[11px] text-amber-200">{sc.untrustedPayloadExcerpt}</p>
            <p class="mt-1 text-slate-300">{sc.explanation}</p>
          </div>
        {/each}
      </div>
    </section>

    <section class="ais-panel" aria-label="Memory Types and Policies">
      <div class="ais-panel-header">
        <div class="ais-panel-title">
          <Icon name="bookmark" size={16} />
          <span>7 Context/Memory Categories & Ephemeral Retention Policies</span>
        </div>
        <a href="/analyze/learning" class="ais-btn no-underline">Analyze → Learning V19</a>
      </div>

      <div class="space-y-1.5 text-xs">
        {#each memoryTypeRows as [mType, resp] (mType)}
          <div class="ais-panel-elevated flex flex-wrap justify-between gap-2">
            <strong class="text-slate-200">{mType}</strong>
            <span class="text-slate-400">{resp}</span>
          </div>
        {/each}
      </div>
    </section>
  </div>

  <!-- 4. P2 Creative Context Digital Twin (Section 21: SC-04 r7) -->
  {#if store.sceneAvailable && store.digitalTwinScenarios[0]}
    {@const twin = store.digitalTwinScenarios[0]}
    <section class="ais-panel" aria-label="Creative Context Digital Twin">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="film" size={16} />
            <span>Creative Context Digital Twin (P2 Reference Scenario) · {twin.title}</span>
          </div>
          <p class="ais-panel-subtitle">
            Reference-based change evaluation without copying the project or claiming real creative
            quality prediction.
          </p>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <span class="ais-badge ais-badge-cap">
            Canonical project mutation: {twin.canonicalProjectMutation}
          </span>
          <span class="ais-badge ais-badge-approval">
            Execution status: {twin.executionStatus}
          </span>
        </div>
      </div>

      <div class="grid gap-2.5 md:grid-cols-3 text-xs">
        {#each twin.beforeAfterComparisons as cmp (cmp.field)}
          <div class="ais-panel-elevated">
            <div class="font-semibold text-slate-200">{cmp.field}</div>
            <div class="mt-1 text-slate-400">Before: {cmp.beforeValue}</div>
            <div class="mt-0.5 text-teal-300">Proposed: {cmp.proposedAfterValue}</div>
          </div>
        {/each}
      </div>
    </section>
  {/if}
</div>
