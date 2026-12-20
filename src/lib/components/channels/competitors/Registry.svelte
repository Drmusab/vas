<script lang="ts">
  import { UsersRound, ChevronRight, Plus, NotebookText } from 'lucide-svelte';
  import { modal } from '$lib/components/shared/modal';
  import { roles, statuses, defaultFilters, type Profile } from '$lib/channels/competitors/domain';
  import {
    fields,
    storeProfile,
    calculateCompetitorRevisionDiff,
    channels,
    resolveCompetitorIdentity,
  } from '$lib/channels/competitors/registry';
  import { go, inspect, type Props } from '$lib/channels/competitors/selectors';
  let { c, d, m, small, newProfile = $bindable() }: Props & { newProfile: boolean } = $props();
  let form = $state(fields()),
    editing = $state(''),
    err = $state(''),
    archive = $state<Profile | null>(null),
    sort = $state('Registry');
  const abbreviations: Record<string, string> = {
    youtube: 'YT',
    tiktok: 'TT',
    instagram: 'IG',
    linkedin: 'LI',
    substack: 'Substack',
  };
  let duplicate = $derived(resolveCompetitorIdentity(d, c.ws, channels(form), editing));
  let rows = $derived(
    sort === 'Name'
      ? [...m.people].sort((a, b) => a.displayName.localeCompare(b.displayName))
      : m.people,
  );
  function save() {
    err = storeProfile(d, c, form, editing);
    if (err) return;
    c.filters = { ...defaultFilters(), status: '' };
    c.notice = 'Profile revision saved locally.';
    editing = '';
    newProfile = false;
    form = fields();
  }
  function choose(x: Profile) {
    c.selected = x.id;
    c.subject =
      m.results.find((r) => m.visible.some((o) => o.owner === x.id && o.id === r.subject))
        ?.subject ?? '';
    go(c, 'Registry');
  }
</script>

<section class="cp-card cp-registry">
  <div class="cp-row">
    <h2><UsersRound />Competitor Registry / Watchlist</h2>
    {#if small}<button class="push" onclick={() => go(c, 'Registry')}
        >Dossiers <ChevronRight /></button
      >{:else}<button
        class="push"
        onclick={() => {
          editing = '';
          form = fields();
          newProfile = true;
          err = '';
        }}><Plus />New profile</button
      >{/if}
  </div>
  {#if !small}
    <div class="cp-row">
      <select aria-label="Relationship" bind:value={c.filters.role}
        ><option value="">All relationships</option>{#each roles as r}<option>{r}</option
          >{/each}</select
      >
      <select aria-label="Tracking state" bind:value={c.filters.status}
        ><option value="">All states</option>{#each statuses as status}<option>{status}</option
          >{/each}</select
      >
      <select aria-label="Registry order" bind:value={sort}
        ><option>Registry</option><option>Name</option></select
      >
      <button onclick={() => go(c, 'Benchmarks')}>Compare selected ({c.selection.length})</button>
    </div>
  {/if}
  <div class="cp-scroll">
    <table>
      <thead
        ><tr
          ><th>Competitor ({rows.length})</th><th>Relation</th><th>Platforms</th><th
            >{small ? 'State' : 'Tracking'}</th
          >{#if !small}<th>Focus</th><th>Cadence</th><th>Market</th>{/if}</tr
        ></thead
      ><tbody>
        {#each rows as x (x.id)}
          <tr class:chosen={m.owner?.id === x.id}
            ><td
              ><div class="cp-row">
                <input
                  type="checkbox"
                  aria-label={'Compare ' + x.displayName}
                  value={x.id}
                  bind:group={c.selection}
                /><button class="cp-text" onclick={() => choose(x)}>{x.displayName}</button>
              </div></td
            >
            <td
              ><span class="cp-label" data-role={x.tracking.primary}>{x.tracking.primary}</span></td
            >
            <td title={x.publicPlatformRefs.join(' · ')}
              >{x.publicPlatformRefs
                .map((y) => abbreviations[y.split(':')[0]] ?? y.split(':')[0])
                .join(' · ')}</td
            >
            <td class:good={x.tracking.state === 'Tracked'}>{x.tracking.state}</td>
            {#if !small}<td>{x.relevantDomains.join(' · ')}</td><td>{x.observedCadenceLabel}</td><td
                >{x.tracking.locale}</td
              >{/if}</tr
          >
        {:else}<tr><td colspan="4">No profiles match this scope.</td></tr>{/each}
      </tbody>
    </table>
  </div>
  {#if !small && m.owner}
    {@const x = m.owner}
    <div class="cp-row">
      <h3><NotebookText />{x.displayName} · r{x.tracking.revision}</h3>
      <button
        onclick={() => {
          editing = x.id;
          form = fields(x);
          err = '';
        }}>Edit profile</button
      >
      {#each ['Core', 'Watch'] as list}
        <button
          aria-pressed={x.tracking.lists.includes(list)}
          onclick={() =>
            storeProfile(d, c, fields(x), x.id, {
              lists: x.tracking.lists.includes(list)
                ? x.tracking.lists.filter((l) => l !== list)
                : [...x.tracking.lists, list],
            })}>{list} list</button
        >
      {/each}
      <button
        onclick={() => {
          storeProfile(d, c, fields(x), x.id, {
            state: x.tracking.state === 'Tracked' ? 'Paused' : 'Tracked',
          });
          c.filters.status = '';
        }}>{x.tracking.state === 'Tracked' ? 'Pause tracking' : 'Track profile'}</button
      >
      {#if x.tracking.state !== 'Archived'}<button onclick={() => (archive = x)}>Archive</button
        >{/if}
    </div>
    <div class="cp-pair">
      <div class="cp-panel">
        <b>{x.id} · {x.tracking.roles.join(' / ')}</b>
        <p>{x.publicPlatformRefs.join(' · ')}</p>
        <p>{x.editorialPositioning}</p>
        <p>{x.observedFormats.join(' · ')}</p>
        <p>Observed topics · {m.ownerTopics.join(', ') || 'No classified observations'}</p>
        <p>Last observed in scope · {m.lastObserved ?? 'Unknown'}</p>
        <small
          >{x.tracking.scope} · {x.tracking.policy} · {c.runs
            .filter((r) => r.cohort.owners.includes(x.id))
            .map((r) => r.cohort.id)
            .join(', ') || 'No cohorts'}</small
        >
        <details>
          <summary>Profile history</summary
          >{#each c.profiles.filter((y) => y.id === x.id) as prior}<p>
              r{prior.tracking.revision} · {prior.displayName} · {calculateCompetitorRevisionDiff(
                prior,
                x,
              )
                .map((change) => change.path)
                .join(', ')}
            </p>{:else}Initial revision{/each}
        </details>
      </div>
      <div class="cp-panel">
        <b>Observation history · inspect performance and counterexamples</b>
        <small
          >Positive · {m.ownerOutliers
            .filter((r) => r.classification === 'Positive')
            .map((r) => r.subject)
            .join(', ') || 'None'} · Negative · {m.ownerOutliers
            .filter((r) => r.classification === 'Negative')
            .map((r) => r.subject)
            .join(', ') || 'None'}</small
        >
        <div class="cp-row">
          {#each m.visible.filter((o) => o.owner === x.id) as o}<button
              onclick={() =>
                inspect(
                  c,
                  o.id,
                  m.results.some((r) => r.subject === o.id) ? 'Benchmarks' : 'Evidence & Handoffs',
                )}>{o.id} · {o.observed.slice(0, 10)}</button
            >{:else}No public samples in scope.{/each}
        </div>
        <button onclick={() => go(c, 'Evidence & Handoffs')}>Public observation ledger</button>
      </div>
    </div>
  {/if}
</section>
{#if !small && (newProfile || editing)}
  <dialog
    use:modal
    aria-label="Competitor profile"
    onclose={() => {
      newProfile = false;
      editing = '';
      form = fields();
      err = '';
    }}
  >
    <form
      onsubmit={(ev) => {
        ev.preventDefault();
        save();
      }}
    >
      <h2>{editing ? 'Edit profile' : 'Add fictional competitor'}</h2>
      <label>Name<input aria-label="Competitor name" required bind:value={form.name} /></label>
      <label
        >External references<input
          aria-label="External references"
          placeholder="youtube:@demo, tiktok:@demo"
          required
          bind:value={form.channel}
        /></label
      >
      <div class="cp-pair">
        <label
          >Primary relationship<select bind:value={form.primary}
            >{#each roles as r}<option>{r}</option>{/each}</select
          ></label
        >
        <label>Language and market<input required bind:value={form.locale} /></label>
      </div>
      <div class="cp-row">
        Also relevant{#each roles as r}<label
            ><input type="checkbox" value={r} bind:group={form.roles} />{r}</label
          >{/each}
      </div>
      <label>Niche<input aria-label="Profile niche" required bind:value={form.niche} /></label>
      <label
        >Creative positioning<input
          aria-label="Creative positioning"
          required
          bind:value={form.position}
        /></label
      >
      <div class="cp-pair">
        <label>Observed cadence<input bind:value={form.cadence} /></label><label
          >Formats<input bind:value={form.formats} /></label
        >
      </div>
      {#if err}<p role="alert" class="amber">{err}</p>{/if}
      <div class="cp-row">
        <button
          type="button"
          onclick={() => {
            newProfile = false;
            editing = '';
            form = fields();
            err = '';
          }}>Cancel</button
        >
        {#if duplicate}<button
            type="button"
            onclick={() => {
              c.selected = duplicate!.id;
              c.filters = { ...defaultFilters(), status: '' };
              newProfile = false;
              editing = '';
              form = fields();
              err = '';
            }}>Open existing identity</button
          >{/if}
        <button class="primary">Save profile</button>
      </div>
    </form>
  </dialog>{/if}
{#if archive}<dialog use:modal onclose={() => (archive = null)}>
    <h2>Archive {archive.displayName}?</h2>
    <p>History will remain available through All states.</p>
    <button onclick={() => (archive = null)}>Cancel</button><button
      onclick={() => {
        if (archive) storeProfile(d, c, fields(archive), archive.id, { state: 'Archived' });
        archive = null;
      }}>Confirm archive</button
    >
  </dialog>{/if}
