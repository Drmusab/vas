<script lang="ts">
  import { clock, methods } from '$lib/shot-list/models';
  import {
    Camera,
    Layers,
    Flag,
    Monitor,
    Film,
    Image,
    PenTool,
    CheckCircle2,
    AlertTriangle,
  } from 'lucide-svelte';
  import type { Workspace } from '$lib/shot-list/workspace.svelte';
  let { w, lens, compact = false }: { w: Workspace; lens: string; compact?: boolean } = $props();
  let covered = $derived(w.coverage.filter((c) => !w.scene || c.record.scene === w.scene));
  const icons = [Camera, Film, Image, Layers, PenTool, Monitor, Flag];
</script>

{#if lens === 'Setup groups'}<div class="sl-groups">
    {#each w.groups.filter( (g) => g.shots.some((s) => !w.scene || s.scene === w.scene) ) as g}{@const members =
        g.shots.filter((s) => !w.scene || s.scene === w.scene)}{@const I =
        icons[methods.indexOf(g.method)]}<button onclick={() => w.open('Setup proposal', g.key)}
        ><I /><b>{g.name}</b><small
          >{members.length} shots · {clock(members.reduce((n, s) => n + s.ms, 0))} screen</small
        ><span
          >{members
            .slice(0, 3)
            .map((s) => '#' + s.number)
            .join(' · ')}{members.length > 3 ? ' …' : ''}</span
        ></button
      >{:else}<p>No setups in this scene.</p>{/each}
  </div>
  <button class="sl-more" onclick={() => w.open('Setup proposal')}>Review execution order →</button>
{:else if lens === 'Coverage'}<div class="sl-list">
    {#each covered as c}{@const I = c.state === 'Covered' ? CheckCircle2 : AlertTriangle}<button
        onclick={() => w.open('Coverage contract', c.record.id)}
        ><I /><span>{c.record.category}</span><small class:good={c.state === 'Covered'}
          >{c.state}</small
        ></button
      >{:else}<p>Add a coverage requirement for this scene.</p>{/each}
  </div>
  {#if !compact}<button onclick={() => w.open('Coverage contract')}>Edit coverage contract</button
    >{/if}
{:else}<div class="sl-bars">
    {#each methods as m}{@const shots = w.story.filter((s) => s.spec.kind === m)}{@const ready =
        shots.filter((s) => w.checks.get(s.id)?.state === 'Ready').length}{#if shots.length}<button
          onclick={() => {
            w.method = m;
            w.view = 'Table';
            w.filter = 'All';
          }}
          ><span>{m}</span><progress max={shots.length} value={ready}></progress><small
            >{ready}/{shots.length}</small
          ></button
        >{/if}{/each}
  </div>
  <small>Ready shots / shots using this method</small>{/if}
