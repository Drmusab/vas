<script lang="ts">
  import { BrainCircuit } from 'lucide-svelte';
</script>

<div class="art" aria-hidden="true">
  <svg
    viewBox="0 0 200 116"
    preserveAspectRatio="xMidYMid slice"
    width="100%"
    height="100%"
    fill="none"
  >
    {#each Array(19) as _, j}
      <path
        d={`M-8 ${55 + j * 3} Q33 ${6 + j * 3} 92 ${47 + j * 2} T210 ${4 + j * 5}`}
        stroke={j % 3 === 0 ? '#309df8' : '#2ae1ff'}
        stroke-opacity={0.18 + j / 95}
        stroke-width=".6"
      />
    {/each}
    {#each Array(26) as _, j}
      <circle cx={(j * 37) % 200} cy={(j * 31) % 116} r={j % 3 === 0 ? 1.35 : 0.7} fill="#7de5ff" />
    {/each}
  </svg>
  <BrainCircuit strokeWidth={1.2} />
</div>

<style>
  .art {
    position: relative;
    isolation: isolate;
    border-radius: 6px;
    overflow: hidden;
    background: radial-gradient(ellipse at center, #1575bc 0%, #063365 36%, #041027 75%);
    border: 1px solid #236491;
    min-height: 48px;
    align-self: stretch;
  }
  .art > svg {
    position: absolute;
    inset: 0;
  }
  .art :global(.lucide) {
    position: absolute;
    top: 14%;
    height: 72%;
    width: 100%;
    color: #acfcff;
    filter: drop-shadow(0 0 5px #007eff);
  }
</style>
