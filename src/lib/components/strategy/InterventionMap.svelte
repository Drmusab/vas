<script lang="ts">
  import { type Desk } from '$lib/strategy/domain';
  import type { GrowthInterventionPlan } from '$lib/strategy/intervention';
  import { lastEvent, receiptsFor } from '$lib/strategy/intervention-rules';
  let { s, p }: { s: Desk; p: GrowthInterventionPlan } = $props();
  let items = $derived(receiptsFor(s, p).filter((h) => h.operation === 'Deployment'));
</script>

<div class="gp-graph">
  <svg
    viewBox={'0 0 570 ' + (p.steps.length * 60 + 27)}
    role="img"
    aria-label="Read-only step dependencies with owners, outputs and receiving status"
  >
    <defs
      ><marker
        id="gp-arrow"
        viewBox="0 0 10 10"
        refX="9"
        refY="5"
        markerWidth="6"
        markerHeight="6"
        orient="auto"><path fill="#4bdac6" d="M0 0L10 5L0 10Z" /></marker
      ></defs
    >
    <g fill="#a5bbc9" font-size="12"
      ><text x="66" y="15">Step</text><text x="125" y="15">Owner and inputs</text><text
        x="324"
        y="15">Expected output</text
      ><text x="454" y="15">Response</text></g
    >
    {#each p.steps as z, i}
      {@const y = i * 60 + 51}
      {@const h = items.find((x) => x.step === z.id)}
      {#each z.prerequisites as dep}
        {@const j = p.steps.findIndex((x) => x.id === dep)}
        {@const x = 42 - 8 * (i - j)}
        <path
          d={'M 65 ' + (j * 60 + 51) + ' H ' + x + ' V ' + y + ' H 64'}
          fill="none"
          stroke="#4bdac6"
          stroke-width="1.6"
          marker-end="url(#gp-arrow)"
        />
      {/each}
      <g transform={'translate(65 ' + (y - 22) + ')'} font-size="12" fill="#e3f5f8">
        <rect width="497" height="45" rx="7" fill="#112f3c" stroke="#2b6268" />
        <rect width="38" height="45" rx="7" fill="#074442" stroke="#38c6af" />
        <text x="10" y="27" font-weight="bold">{z.id}</text>
        <text x="60" y="18">{z.owner}</text>
        <text x="60" y="35" fill="#97b5c5">{z.prerequisites.join(' + ') || 'Entry'}</text>
        <text x="259" y="27">{z.output}</text>
        <text x="389" y="27" fill="#73e2d5" font-size="11"
          >{z.owner === 'Strategy'
            ? 'Internal'
            : h
              ? lastEvent(s, h.id)?.action
              : 'No request'}</text
        ></g
      >
    {/each}
  </svg>
</div>
<small>Arrows show prerequisites. Switch to Sequence to change the plan.</small>
