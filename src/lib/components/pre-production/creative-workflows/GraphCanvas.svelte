<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { GraphProjectionLayer, ID, SemanticZoomLevel } from '$lib/creative-workflows/domain';
  import type { CreativeWorkflowsStore } from '$lib/creative-workflows/workspace.svelte';

  let { store }: { store: CreativeWorkflowsStore } = $props();
  let stage: HTMLDivElement;
  let livePan = $state<{ x: number; y: number } | null>(null);
  const layouts = $derived(new Map(store.activeLayout.nodeLayouts.map((l) => [l.nodeId, l])));
  const minimapBounds = $derived.by(() => {
    const positions = store.projectedNodes.map((node) => layouts.get(node.id) ?? { x: 80, y: 80 });
    if (!positions.length) return '0 0 236 96';
    const xs = positions.map((p) => p.x),
      ys = positions.map((p) => p.y);
    const x = Math.min(...xs),
      y = Math.min(...ys);
    return [x - 12, y - 12, Math.max(...xs) - x + 260, Math.max(...ys) - y + 120].join(' ');
  });

  let draggingNode = $state<{
    nodeId: ID;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  let panningCanvas = $state<{
    startClientX: number;
    startClientY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  let liveDragOffset = $state<{ nodeId: ID; x: number; y: number } | null>(null);

  const PROJECTIONS: readonly { id: GraphProjectionLayer; label: string }[] = [
    { id: 'intent', label: 'L1 Intent' },
    { id: 'council', label: 'L2 Council' },
    { id: 'execution', label: 'L3 Execution' },
    { id: 'runtime', label: 'L4 Runtime' },
    { id: 'artifact', label: 'L5 Artifact' },
  ];

  const ZOOM_MODES: readonly { id: SemanticZoomLevel; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'authoring', label: 'Authoring' },
    { id: 'technical', label: 'Technical' },
  ];

  function coordsForNode(nodeId: ID): { x: number; y: number } {
    if (liveDragOffset && liveDragOffset.nodeId === nodeId) {
      return { x: liveDragOffset.x, y: liveDragOffset.y };
    }
    const found = layouts.get(nodeId);
    return found ? { x: found.x, y: found.y } : { x: 80, y: 80 };
  }

  function portAnchor(nodeId: ID, portId: ID, direction: 'input' | 'output') {
    const pos = coordsForNode(nodeId);
    const node = store.nodesById.get(nodeId);
    const def = node ? store.definitionsById.get(node.definitionId) : undefined;
    const list = direction === 'input' ? (def?.inputPorts ?? []) : (def?.outputPorts ?? []);
    const idx = Math.max(
      0,
      list.findIndex((p) => p.id === portId),
    );
    return {
      x: direction === 'input' ? pos.x : pos.x + 236,
      y:
        store.semanticZoom === 'overview'
          ? pos.y + 20
          : pos.y + 54 + (idx + (direction === 'output' ? (def?.inputPorts.length ?? 0) : 0)) * 26,
    };
  }

  function bezierPath(x1: number, y1: number, x2: number, y2: number): string {
    const dx = Math.max(54, Math.abs(x2 - x1) * 0.45);
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  }

  function startNodeDrag(e: PointerEvent, nodeId: ID) {
    if (e.button !== 0) return;
    e.stopPropagation();
    const pos = coordsForNode(nodeId);
    draggingNode = {
      nodeId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
    if (!e.shiftKey && !store.selectedNodeIds.includes(nodeId)) {
      store.selectedNodeIds = [nodeId];
    }
  }

  function startCanvasPan(e: PointerEvent) {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('.cw-node-card, .cw-minimap, button')) return;
    panningCanvas = {
      startClientX: e.clientX,
      startClientY: e.clientY,
      origPanX: store.activeLayout.viewport.x,
      origPanY: store.activeLayout.viewport.y,
    };
  }

  function handlePointerMove(e: PointerEvent) {
    if (draggingNode) {
      const z = store.activeLayout.viewport.zoom || 1;
      const nx = draggingNode.origX + (e.clientX - draggingNode.startClientX) / z;
      const ny = draggingNode.origY + (e.clientY - draggingNode.startClientY) / z;
      liveDragOffset = { nodeId: draggingNode.nodeId, x: nx, y: ny };
    } else if (panningCanvas) {
      const nx = panningCanvas.origPanX + (e.clientX - panningCanvas.startClientX);
      const ny = panningCanvas.origPanY + (e.clientY - panningCanvas.startClientY);
      livePan = { x: nx, y: ny };
    }
  }

  function handlePointerUp() {
    if (draggingNode && liveDragOffset) {
      store.moveNodeLayout(draggingNode.nodeId, liveDragOffset.x, liveDragOffset.y, true);
    }
    if (panningCanvas && livePan)
      store.updateViewport(livePan.x, livePan.y, store.activeLayout.viewport.zoom);
    cancelGesture();
  }

  function cancelGesture() {
    draggingNode = null;
    liveDragOffset = null;
    livePan = null;
    panningCanvas = null;
  }

  function zoomAt(delta: number, x = stage.clientWidth / 2, y = stage.clientHeight / 2) {
    const vp = store.activeLayout.viewport;
    const zoom = Math.max(0.02, Math.min(1.8, vp.zoom + delta));
    const ratio = zoom / vp.zoom;
    store.updateViewport(x - (x - vp.x) * ratio, y - (y - vp.y) * ratio, zoom);
  }

  function handleWheel(e: WheelEvent) {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    const rect = stage.getBoundingClientRect();
    zoomAt(delta, e.clientX - rect.left, e.clientY - rect.top);
  }

  function fitCanvasToView() {
    const cards = Array.from(stage.querySelectorAll<HTMLElement>('.cw-node-card'));
    if (!cards.length) return;
    const left = Math.min(...cards.map((card) => card.offsetLeft));
    const top = Math.min(...cards.map((card) => card.offsetTop));
    const width = Math.max(...cards.map((card) => card.offsetLeft + card.offsetWidth)) - left;
    const height = Math.max(...cards.map((card) => card.offsetTop + card.offsetHeight)) - top;
    const zoom = Math.max(
      0.02,
      Math.min(1.8, (stage.clientWidth - 32) / width, (stage.clientHeight - 32) / height),
    );
    store.updateViewport(
      (stage.clientWidth - width * zoom) / 2 - left * zoom,
      (stage.clientHeight - height * zoom) / 2 - top * zoom,
      zoom,
    );
  }

  function handlePortClick(nodeId: ID, portId: ID, direction: 'input' | 'output') {
    if (direction === 'output') {
      store.pendingSourcePort = { nodeId, portId };
      store.notify(
        'info',
        `Selected output port "${portId}" — click any target input port or choose a Compatible Suggestion in the Left Rail.`,
      );
      return;
    }
    if (store.pendingSourcePort) {
      store.connectPorts(
        store.pendingSourcePort.nodeId,
        store.pendingSourcePort.portId,
        nodeId,
        portId,
      );
    } else {
      // Attempt invalid input->input demonstration if user clicks input twice, or guide user
      store.notify(
        'info',
        'Click an output port (right side of a node) first to start a connection.',
      );
    }
  }

  function handleCanvasKeydown(e: KeyboardEvent) {
    if (
      document.activeElement &&
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)
    ) {
      return;
    }
    if (e.key === 'Escape') {
      store.pendingSourcePort = null;
      return;
    }
    if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) {
      store.focusMode = !store.focusMode;
      return;
    }
    const primaryId = store.selectedNodeIds[0];
    if (!primaryId) return;
    const pos = coordsForNode(primaryId);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      store.moveNodeLayout(primaryId, pos.x + 16, pos.y);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      store.moveNodeLayout(primaryId, pos.x - 16, pos.y);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      store.moveNodeLayout(primaryId, pos.x, pos.y + 16);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      store.moveNodeLayout(primaryId, pos.x, pos.y - 16);
    } else if (e.key === 'Delete') {
      e.preventDefault();
      store.deleteSelectedNodes();
    }
  }
</script>

<svelte:window
  onpointermove={handlePointerMove}
  onpointerup={handlePointerUp}
  onpointercancel={cancelGesture}
  onblur={cancelGesture}
/>

<div class="flex flex-1 flex-col min-h-0">
  <!-- Canvas Projection, Semantic Zoom & Graph Action Toolbar -->
  <div class="cw-canvas-toolbar" role="toolbar" aria-label="Graph Canvas controls">
    <div class="flex flex-wrap items-center gap-1.5">
      <div class="cw-mobile-rail-triggers">
        <button
          type="button"
          class="cw-btn"
          onclick={() => {
            store.leftDrawerOpen = !store.leftDrawerOpen;
            store.rightDrawerOpen = false;
          }}
        >
          <Icon name="layers" size={12} />
          <span>Nodes</span>
        </button>
        <button
          type="button"
          class="cw-btn"
          onclick={() => {
            store.rightDrawerOpen = !store.rightDrawerOpen;
            store.leftDrawerOpen = false;
          }}
        >
          <Icon name="panel" size={12} />
          <span>Inspector</span>
        </button>
      </div>

      <span class="text-[9.5px] font-semibold text-slate-400">Projection:</span>
      {#each PROJECTIONS as proj (proj.id)}
        <button
          type="button"
          class="cw-btn px-2 py-1 text-[9px]"
          class:primary={store.activeProjection === proj.id}
          onclick={() => (store.activeProjection = proj.id)}
        >
          {proj.label}
        </button>
      {/each}

      <span class="ml-1 text-[9.5px] font-semibold text-slate-400">Detail:</span>
      {#each ZOOM_MODES as zm (zm.id)}
        <button
          type="button"
          class="cw-btn px-2 py-1 text-[9px]"
          class:primary={store.semanticZoom === zm.id}
          onclick={() => (store.semanticZoom = zm.id)}
        >
          {zm.label}
        </button>
      {/each}
    </div>

    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="cw-btn"
        title="Simulate Shot 02 Revision Update & Selective Stale Propagation (Scenario J)"
        disabled={!store.canReviseShot02}
        onclick={() => {
          store.simulateShot02RevisionUpdate();
          store.dockMode = 'temporal-map';
          store.dockCollapsed = false;
        }}
      >
        <Icon name="refresh" size={12} />
        <span>Revise Shot 02 (Impact)</span>
      </button>

      <button
        type="button"
        class="cw-btn"
        disabled={store.selectedNodeIds.length < 2}
        onclick={() => store.groupSelectedNodes()}
      >
        <span>Group ({store.selectedNodeIds.length})</span>
      </button>

      <button
        type="button"
        class="cw-btn"
        disabled={!store.primarySelectedNode}
        onclick={() =>
          store.primarySelectedNode && store.duplicateNode(store.primarySelectedNode.id)}
      >
        <Icon name="copy" size={12} />
        <span>Duplicate</span>
      </button>

      <button
        type="button"
        class="cw-btn danger"
        disabled={store.selectedNodeIds.length === 0}
        onclick={() => store.deleteSelectedNodes()}
      >
        <Icon name="trash" size={12} />
        <span>Delete</span>
      </button>

      <button
        type="button"
        class="cw-btn"
        aria-label="Zoom out canvas"
        onclick={() => zoomAt(-0.1)}
      >
        <span>−</span>
      </button>
      <span class="cw-pill">{Math.round(store.activeLayout.viewport.zoom * 100)}%</span>
      <button type="button" class="cw-btn" aria-label="Zoom in canvas" onclick={() => zoomAt(0.1)}>
        <span>+</span>
      </button>
      <button
        type="button"
        class="cw-btn"
        disabled={!store.projectedNodes.length}
        onclick={fitCanvasToView}
      >
        <span>Fit</span>
      </button>
    </div>
  </div>

  <!-- Interactive Infinite Graph Stage -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div
    bind:this={stage}
    class="cw-canvas-stage"
    role="region"
    aria-label="Creative Workflow Graph Canvas"
    onpointerdown={startCanvasPan}
    onkeydown={handleCanvasKeydown}
    onwheel={handleWheel}
  >
    <div
      class="cw-world-layer"
      style={`transform: translate(${livePan?.x ?? store.activeLayout.viewport.x}px, ${livePan?.y ?? store.activeLayout.viewport.y}px) scale(${store.activeLayout.viewport.zoom});`}
    >
      <!-- SVG Typed Edges Layer -->
      <svg class="cw-edges-svg" aria-label="Typed Graph Connections">
        {#each store.projectedEdges as edge (edge.id)}
          {@const src = portAnchor(edge.source.nodeId, edge.source.portId, 'output')}
          {@const tgt = portAnchor(edge.target.nodeId, edge.target.portId, 'input')}
          {@const d = bezierPath(src.x, src.y, tgt.x, tgt.y)}
          {@const strokeColor =
            edge.kind === 'approval'
              ? '#fbbf24'
              : edge.kind === 'context'
                ? '#38bdf8'
                : edge.kind === 'control'
                  ? '#94a3b8'
                  : '#2dd4bf'}
          <g>
            <path
              {d}
              fill="none"
              stroke={store.selectedEdgeId === edge.id ? '#ffffff' : strokeColor}
              stroke-width={store.selectedEdgeId === edge.id ? 3 : 2}
              stroke-dasharray={edge.kind === 'context' ? '5 4' : undefined}
            />
            <path
              class="cw-edge-hit"
              {d}
              fill="none"
              stroke="transparent"
              stroke-width="14"
              role="button"
              tabindex="0"
              aria-label={`Select edge ${edge.id}`}
              onclick={() => (store.selectedEdgeId = edge.id)}
              onkeydown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  store.selectedEdgeId = edge.id;
                }
              }}
            />
            <text
              x={(src.x + tgt.x) / 2}
              y={(src.y + tgt.y) / 2 - 6}
              fill="#94a3b8"
              font-size="9"
              text-anchor="middle"
            >
              {edge.kind}
            </text>
          </g>
        {/each}
      </svg>

      <!-- Keyed HTML Node Cards -->
      {#each store.projectedNodes as node (node.id)}
        {@const pos = coordsForNode(node.id)}
        {@const def = store.definitionsById.get(node.definitionId)}
        {@const vState = store.nodeVisualState(node.id)}
        {@const isSelected = store.selectedNodeIds.includes(node.id)}
        <article
          class="cw-node-card"
          class:selected={isSelected}
          class:stale={vState === 'stale'}
          class:failed={vState === 'failed'}
          class:unavailable={vState === 'unavailable'}
          class:disabled={!node.enabled}
          style={`left: ${pos.x}px; top: ${pos.y}px;`}
          data-node-id={node.id}
          data-visual-state={vState}
        >
          <div
            class="cw-node-header"
            data-cat={def?.category ?? 'data'}
            role="button"
            tabindex="0"
            aria-label={`Select node ${node.label}`}
            onpointerdown={(e) => startNodeDrag(e, node.id)}
            onclick={(e) => {
              if (e.shiftKey) {
                store.selectedNodeIds = isSelected
                  ? store.selectedNodeIds.filter((id) => id !== node.id)
                  : [...store.selectedNodeIds, node.id];
              } else {
                store.selectedNodeIds = [node.id];
              }
            }}
            onkeydown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                store.selectedNodeIds = [node.id];
              }
            }}
          >
            <div class="min-w-0">
              <div
                class="flex items-center gap-1 text-[8.5px] uppercase tracking-wider text-slate-300"
              >
                <span>[{def?.category ?? 'unknown'}]</span>
                <span>·</span>
                <span>{def?.runtime ?? 'unknown'}</span>
              </div>
              <strong class="block truncate text-[10.5px] text-slate-100">{node.label}</strong>
            </div>
            <span
              class="cw-pill text-[8px]"
              class:ok={vState === 'completed' || vState === 'ready'}
              class:sim={vState === 'stale' || vState === 'review-required'}
              class:err={vState === 'failed' || vState === 'unavailable'}
            >
              {vState}
            </span>
          </div>

          {#if store.semanticZoom === 'overview'}
            <div class="px-2.5 py-2 text-[9px] text-slate-400">
              Stage Overview · {def?.inputPorts.length ?? 0} in / {def?.outputPorts.length ?? 0} out
            </div>
          {:else}
            <!-- Typed Input & Output Ports -->
            <div class="py-1.5">
              {#each def?.inputPorts ?? [] as inPort (inPort.id)}
                <div class="cw-port-row">
                  <button
                    type="button"
                    class="cw-port-btn"
                    data-port-in={`${node.id}:${inPort.id}`}
                    onclick={() => handlePortClick(node.id, inPort.id, 'input')}
                    title={`Input Port: ${inPort.name} (${inPort.type}, ${inPort.cardinality}${inPort.required ? ', required' : ''})`}
                  >
                    <span class="cw-port-dot"></span>
                    <span>{inPort.name}</span>
                    <span class="text-slate-400">({inPort.type})</span>
                  </button>
                  {#if inPort.required}
                    <span class="text-[8px] text-amber-300">req</span>
                  {/if}
                </div>
              {/each}

              {#each def?.outputPorts ?? [] as outPort (outPort.id)}
                <div class="cw-port-row justify-end">
                  <button
                    type="button"
                    class="cw-port-btn"
                    class:pending={store.pendingSourcePort?.nodeId === node.id &&
                      store.pendingSourcePort?.portId === outPort.id}
                    data-port-out={`${node.id}:${outPort.id}`}
                    onclick={() => handlePortClick(node.id, outPort.id, 'output')}
                    title={`Output Port: ${outPort.name} (${outPort.type}, ${outPort.cardinality})`}
                  >
                    <span>{outPort.name}</span>
                    <span class="text-slate-400">({outPort.type})</span>
                    <span class="cw-port-dot"></span>
                  </button>
                </div>
              {/each}
            </div>

            {#if store.semanticZoom === 'technical' || isSelected}
              <div
                class="border-t border-slate-800 bg-slate-950/50 px-2.5 py-1.5 text-[8.5px] text-slate-400"
              >
                <div>
                  Def: <span class="font-mono text-slate-300"
                    >{node.definitionId}@{node.definitionVersionId}</span
                  >
                </div>
                {#if node.parameters.length > 0}
                  <div class="truncate">
                    Params:
                    {node.parameters
                      .map((p) =>
                        p.value.kind === 'reference'
                          ? `${p.key}=${p.value.value.entityId}@${p.value.value.revisionId}`
                          : `${p.key}=${String(p.value.value)}`,
                      )
                      .join(', ')}
                  </div>
                {/if}
                {#if node.subgraphId}
                  <button
                    type="button"
                    class="mt-1 text-teal-300 underline"
                    onclick={() => {
                      store.selectedSubgraphId = node.subgraphId!;
                      store.inspectorMode = 'subgraph-inspector';
                      store.rightDrawerOpen = true;
                    }}
                  >
                    Inspect Native Subgraph ({node.subgraphId})
                  </button>
                {/if}
              </div>
            {/if}
          {/if}
        </article>
      {/each}
    </div>

    <!-- Selected Edge Disconnect Floating Pill -->
    {#if store.selectedEdgeId}
      <div
        class="absolute left-3 bottom-3 flex items-center gap-2 rounded-md border border-slate-700 bg-slate-900/95 px-3 py-1.5 text-[10px]"
      >
        <span>Selected Edge: <strong>{store.selectedEdgeId}</strong></span>
        <button
          type="button"
          class="cw-btn danger py-0.5 text-[9px]"
          onclick={() => store.selectedEdgeId && store.disconnectEdge(store.selectedEdgeId)}
        >
          Disconnect Edge
        </button>
        <button type="button" class="text-slate-400" onclick={() => (store.selectedEdgeId = null)}>
          ✕
        </button>
      </div>
    {/if}

    <!-- Interactive Minimap -->
    <div class="cw-minimap" aria-label="Graph Minimap">
      <div class="mb-1 flex items-center justify-between text-[8px] text-slate-400">
        <span>Minimap ({store.projectedNodes.length}n)</span>
        <span>{store.activeProjection}</span>
      </div>
      <svg viewBox={minimapBounds} class="h-[72px] w-full rounded bg-slate-950/90">
        {#each store.projectedNodes as n (n.id)}
          {@const p = coordsForNode(n.id)}
          <rect
            x={p.x}
            y={p.y}
            width="236"
            height="96"
            rx="6"
            fill={store.selectedNodeIds.includes(n.id) ? '#2dd4bf' : '#334155'}
          />
        {/each}
      </svg>
    </div>
  </div>
</div>
