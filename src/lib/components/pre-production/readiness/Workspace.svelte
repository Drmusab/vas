<script lang="ts">
  import PackageTransfer from '$lib/components/shared/PackageTransfer.svelte';
  import { onMount } from 'svelte';
  import {
    ClipboardList,
    RefreshCw,
    ShieldCheck,
    Search,
    SlidersHorizontal,
    PanelRight,
    Table2,
    Layers3,
    CheckCheck,
    FileCheck2,
    ArrowUpRight,
    FolderInput,
    ListTree,
    Fingerprint,
    Waypoints,
  } from 'lucide-svelte';
  import { Workspace, filters, time } from '$lib/readiness/workspace.svelte';
  import Badge from './Badge.svelte';
  import Inspector from './Inspector.svelte';
  import Navigator from './Navigator.svelte';
  import Lower from './Lower.svelte';
  import Dialog from './Dialog.svelte';
  import '$lib/readiness/workspace.css';
  import { productionSession } from '$lib/integration/session';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  const session = productionSession();
  const w = session.owner(Workspace);
  showWorkspace(session.workspaceLabel, () => w.repo.target(w.gate).workspace);
  let mounted = $state(false);
  onMount(() => {
    mounted = true;
  });
  let v = $derived(w.snapshot);
</script>

<div class="readiness" data-ready={mounted}>
  <header class="rd-top">
    <div class="rd-heading">
      <span class="rd-emblem"><ClipboardList /></span>
      <div>
        <h1>Production Plan <span>/</span> Readiness</h1>
        <p>Production readiness &amp; authorization control</p>
      </div>
    </div>
    <div class="rd-id"><Fingerprint />{v.t.id} · {v.saved?.id ?? 'Unevaluated'}</div>
    <Badge value={v.status} /><span class="rd-spacer"></span>
    <button class="rd-policy" onclick={() => w.open('Policy workshop')}
      ><ShieldCheck />{v.p.name} v{v.p.version}</button
    >
    <select aria-label="Gate target" value={w.gate} onchange={(e) => w.go(e.currentTarget.value)}
      >{#each w.repo.targets as t}<option value={t.id}>{t.title}</option>{/each}</select
    >
  </header>
  <div class="rd-command">
    <label class="rd-search"
      ><Search /><input
        aria-label="Search readiness"
        placeholder="Search gates, requirements, evidence…"
        bind:value={w.search}
      /></label
    >
    <nav aria-label="Readiness filters">
      {#each filters as f}<button
          class:active={w.filter === f}
          aria-pressed={w.filter === f}
          onclick={() => {
            w.filter = f;
          }}>{f}</button
        >{/each}
    </nav>
    <span class="rd-spacer"></span><button onclick={() => w.rerun()}
      ><RefreshCw />Re-evaluate</button
    ><button class="rd-primary" onclick={() => w.open('Authorization review')}
      ><CheckCheck />Authorize / Update</button
    >
  </div>
  <div class="rd-context">
    <span><i></i>{v.t.project}</span><span>Local workflow · {time(v.clock)} UTC</span><span
      class="rd-spacer"
    ></span><button onclick={() => w.open('Local scenarios')}><Layers3 />{w.scenario}</button
    ><button onclick={() => w.open('Manifest intake')}><FolderInput />Import handoff</button><button
      class="rd-on-small"
      onclick={() => w.open('Gate navigator')}><ListTree />Gates</button
    ><button class="rd-on-small" onclick={() => w.open('Decision inspector')}
      ><PanelRight />Inspector</button
    >
  </div>
  {#if w.notice && !w.dialog}<p class="rd-notice" role="status">
      {w.notice}
    </p>{/if}{#if w.error && !w.dialog}<p class="rd-error" role="alert">{w.error}</p>{/if}
  <div class="rd-grid">
    <aside class="rd-left"><Navigator {w} /></aside>
    <main class="rd-center">
      <section class="rd-panel rd-matrix">
        <header>
          <h2><Table2 />Readiness Gate Matrix</h2>
          <div>
            <button
              class:active={!w.evidenceView}
              onclick={() => {
                w.evidenceView = false;
                w.filter = 'All';
              }}><Table2 />Matrix</button
            ><button
              class:active={w.evidenceView || w.filter === 'Evidence'}
              onclick={() => {
                w.evidenceView = true;
                w.filter = 'Evidence';
              }}><FileCheck2 />Evidence</button
            >
          </div>
        </header>
        {#if w.filter === 'Policy'}<div class="rd-panel-body">
            <h3>{v.p.name} v{v.p.version}</h3>
            <p>
              {v.p.rules.length} rules · {v.p.roles.join(' + ')} · {v.p.validityHours} h authorization
              validity
            </p>
            {#each v.p.rules.filter((r) => (r.title + ' ' + r.purpose)
                .toLowerCase()
                .includes(w.search.toLowerCase())) as r}<button
                class="rd-listline"
                onclick={() => w.inspect(r.id)}
                ><strong>{r.title}</strong><span>{r.criticality}</span></button
              >{/each}<button onclick={() => w.open('Policy workshop')}
              >Compare policy revisions</button
            >
          </div>
        {:else if w.filter === 'Decisions'}<div class="rd-panel-body">
            <h3>Decision receipts</h3>
            {#each v.session.decisions.filter((a) => (a.id + a.decision + a.reason)
                .toLowerCase()
                .includes(w.search.toLowerCase())) as a}<button
                class="rd-listline"
                onclick={() => w.passport(a.id)}
                ><strong>{a.id}</strong><Badge value={a.decision} />{time(a.at)}</button
              >{:else}<p>
                No matching signed decision. The evaluated scope is available for review.
              </p>{/each}<button onclick={() => w.open('Decision audit')}
              >Inspect audit trail</button
            >
          </div>
        {:else}<div class="rd-matrix-tools">
            <span>{w.rows.length} requirements · {v.t.deliverables.join(', ')}</span><label
              ><SlidersHorizontal /><select aria-label="Sort requirements" bind:value={w.sort}
                ><option>Policy order</option><option>Requirement</option><option>Status</option
                ></select
              ></label
            >
          </div>
          <div class="rd-table-wrap">
            <table>
              <thead
                ><tr
                  ><th>#</th><th>Requirement</th><th>Source module</th><th>Evidence receipt</th
                  >{#if w.evidenceView || w.filter === 'Evidence'}<th>Source revision</th><th
                      >Last verified · UTC</th
                    >{/if}<th>Status</th><th>Class</th></tr
                ></thead
              ><tbody>
                {#each w.rows as r (r.rule.id)}<tr class:chosen={w.rule === r.rule.id}
                    ><td
                      >{String(v.p.rules.findIndex((x) => x.id === r.rule.id) + 1).padStart(
                        2,
                        '0',
                      )}</td
                    ><td
                      ><button class="rd-text" onclick={() => w.inspect(r.rule.id)}
                        >{r.rule.title}</button
                      ></td
                    ><td><span class="rd-module">{r.rule.module}</span></td><td
                      >{#if r.receiptIds.length}<button
                          class="rd-ref"
                          onclick={() => w.inspectReceipt(r.receiptIds[0])}
                          title={time(r.verified) + ' UTC · ' + r.revision}
                          >{r.receiptIds[0]} <ArrowUpRight /></button
                        >{:else}—{/if}</td
                    >{#if w.evidenceView || w.filter === 'Evidence'}<td>{r.revision}</td><td
                        >{time(r.verified)}</td
                      >{/if}<td><Badge value={r.status} /></td><td
                      >{r.rule.waivable ? 'Waivable' : r.rule.criticality}</td
                    ></tr
                  >
                {:else}<tr
                    ><td colspan="8" class="rd-empty"
                      >{v.live.rows.length
                        ? 'No requirements match the filter.'
                        : 'No applicable requirements for this gate.'}</td
                    ></tr
                  >{/each}</tbody
              >
            </table>
          </div>{/if}
      </section>
      <section class="rd-panel rd-blockers">
        <header>
          <h2><Waypoints />Blocker Resolution Dock</h2>
          <small>Dependency ordered</small>
        </header>
        <div class="rd-action-cards">
          {#each w.actions.slice(0, 3) as b}<button
              onclick={() => {
                w.rule = b.rules[0];
                w.open('Blocker resolution');
              }}
              ><span class="rd-kicker">{b.severity} · {b.owner}</span><strong>{b.action}</strong
              ><small>{b.entities.join(' · ')} · {b.status}</small><span class="rd-action-link"
                >Inspect resolution →</span
              ></button
            >{:else}<p>No open corrective actions for this gate.</p>{/each}
        </div>
      </section>
    </main>
    <aside class="rd-right"><Inspector {w} /></aside>
  </div>
  <Lower {w} />
  {#if w.dialog}{#key w.dialog}<Dialog {w} />{/key}{/if}
  <PackageTransfer destination="gate" />
</div>
