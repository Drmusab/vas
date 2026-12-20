<script lang="ts">
  import { evaluateCapabilityRequirements, registryVersion } from '$lib/strategy/assessment';
  import type { Desk, GrowthPlaybook } from '$lib/strategy/domain';
  let { s, p }: { s: Desk; p?: GrowthPlaybook } = $props();
</script>

<small>Registry {registryVersion} · simulation only</small>
{#each evaluateCapabilityRequirements(s, p) as row}
  <details class="st-skill">
    <summary class:st-warn={!row.ready}
      >{row.id} · {row.ready ? 'Ready' : row.optional ? 'Optional gap' : 'Blocked'}</summary
    >
    {row.optional ? 'Optional' : 'Required'} · {row.available ? 'Available' : 'Missing'} · {row.lifecycle}
    · {row.compatible ? 'Compatible' : 'Review revision'} · Authorization {row.authorization} · {row.budget
      ? 'Budget available'
      : 'Budget unavailable'} · Simulation {row.simulated}
  </details>
{/each}
<a href="/ai-system/skills-tools">Open skill registry ↗</a>
