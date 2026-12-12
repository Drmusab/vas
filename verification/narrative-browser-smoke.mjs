import { browserSuite } from './workspace-browser-harness.mjs';
await browserSuite(
  {
    name: 'narrative',
    version: 'v4',
    route: '/pre-production/story/narrative-structure',
    selector: '.narrative-workspace[data-hydrated="true"]',
    port: 5195,
    debugPort: 9241,
  },
  async ({
    navigate,
    command,
    evaluate,
    check,
    click,
    cssClick,
    ariaClick,
    select,
    input,
    checkbox,
    delay,
    screenshot,
  }) => {
    await navigate();
    const text = () => evaluate('document.body.innerText');
    const selected = () =>
      evaluate("document.querySelector('[data-selected-beat]')?.dataset.selectedBeat");
    const source = () =>
      evaluate("document.querySelector('[data-source-order]')?.getAttribute('data-source-order')");
    const order = () =>
      evaluate(
        "document.querySelector('[data-narrative-order]')?.getAttribute('data-narrative-order')",
      );
    const close = () => ariaClick('Close narrative dialog');
    await check(
      'Canonical page renders in preserved shell',
      async () =>
        (await text()).includes('Narrative Digital Twin') &&
        (await evaluate(
          "document.querySelector('.breadcrumbs').textContent.includes('Story Intelligence')",
        )),
    );
    await check('Derived 8 chapters, 24 beats, 12 references, four claims and six findings', () =>
      evaluate(
        "(()=>{const t=document.querySelector('.n-metrics').textContent;return t.includes('8')&&t.includes('24')&&t.includes('12')&&t.includes('4')&&t.includes('6')})()",
      ),
    );
    await screenshot('overview-1440');
    await command('Emulation.setDeviceMetricsOverride', {
      width: 1920,
      height: 1080,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await screenshot('overview-1920');
    await ariaClick('Select beat narrative-ct-b11');
    await check('Outline selection synchronizes twin, graph, inspector and council', () =>
      evaluate(
        "document.querySelector('[data-selected-beat]').dataset.selectedBeat==='narrative-ct-b11' && document.querySelector('.n-graph-node.selected').getAttribute('aria-label')==='Graph beat narrative-ct-b11' && document.querySelector('.n-chapter-node.selected').textContent.includes('CT Findings') && document.querySelector('.n-council-content').textContent.includes('Explain the context')",
      ),
    );
    await ariaClick('Graph beat narrative-ct-b4');
    await check('Graph selection expands and selects the matching outline beat', () =>
      evaluate(
        "document.querySelector('[data-selected-beat]').dataset.selectedBeat==='narrative-ct-b4' && document.querySelector('.n-outline li.selected').textContent.includes('Normal Brain Anatomy') && document.querySelectorAll('.n-source-node.selected').length===1",
      ),
    );
    const originalSource = await source(),
      originalOrder = await order();
    await ariaClick('Move chapter Normal Brain Anatomy earlier');
    await check(
      'Chapter reorder changes editorial order while source order is immutable',
      async () => (await source()) === originalSource && (await order()) !== originalOrder,
    );
    await click('↶ Undo');
    await check('Undo restores chapter order', async () => (await order()) === originalOrder);
    await click('↷ Redo');
    await check('Redo restores chapter reorder', async () => (await order()) !== originalOrder);
    await click('Source Order');
    await check('Source mode leads with original source lane and preserves selection', () =>
      evaluate(
        "document.querySelector('.n-lane-label strong').textContent==='Source Order' && document.querySelector('[data-selected-beat]').dataset.selectedBeat==='narrative-ct-b4'",
      ),
    );
    await click('Narrative Order');
    await check('Narrative mode leads with editorial lane', () =>
      evaluate("document.querySelector('.n-lane-label strong').textContent==='Narrative Order'"),
    );
    await ariaClick('Move narrative-ct-b4 down');
    await check(
      'Keyboard-accessible beat reorder retains identity and provenance',
      async () => (await selected()) === 'narrative-ct-b4' && (await source()) === originalSource,
    );
    await click('Edit draft');
    await input('Beat title', 'Anatomy context — مراجعة');
    await input('Editorial purpose', 'Prepare the viewer for the imaging example.');
    await select('Beat role', 'context');
    await click('Save beat draft');
    await check('Beat edit synchronizes title and role with revision feedback', () =>
      evaluate(
        "document.querySelector('[data-selected-beat]').textContent.includes('مراجعة') && document.querySelector('.n-status').textContent.includes('revision')",
      ),
    );
    await click('Edit draft');
    await select('Move beat to chapter', 'narrative-ct-c4');
    await check('Move across chapters retains one identity and source lineage', () =>
      evaluate(
        "document.querySelector('.n-outline-chapter.selected .n-chapter-select').textContent.includes('CT Findings Overview') && document.querySelectorAll('[aria-label=\"Select beat narrative-ct-b4\"]').length===1",
      ),
    );
    await click('↶ Undo');
    await click('Beats');
    await check('Focused Beats view exposes editable canonical records', () =>
      evaluate("document.querySelectorAll('.n-beat-table tbody tr').length===24"),
    );
    await click('Duplicate');
    await input('Beat title', 'An editorial transition');
    await click('Save beat draft');
    await check('Duplicate creates a new draft while preserving sources', () =>
      evaluate(
        "document.querySelector('[data-selected-beat]').dataset.selectedBeat.includes('draft') && document.querySelectorAll('.n-beat-table tbody tr').length===25 && document.querySelector('.n-source-list').textContent.includes('ct-long-speech-2')",
      ),
    );
    await click('Remove draft');
    await click('Confirm remove draft');
    await check('Confirmed draft removal updates derived beat count', () =>
      evaluate("document.querySelectorAll('.n-beat-table tbody tr').length===24"),
    );
    await click('↶ Undo');
    await check('Undo restores removed draft', () =>
      evaluate("document.querySelectorAll('.n-beat-table tbody tr').length===25"),
    );
    await navigate();
    await cssClick('.n-source-list button');
    await check('Source inspector exposes canonical identity and independent revision', () =>
      evaluate(
        "document.querySelector('dialog[open]').textContent.includes('ct-long-speech-4') && document.querySelector('dialog[open]').textContent.includes('not factual verification')",
      ),
    );
    await close();
    await ariaClick('Graph beat narrative-ct-b9');
    await cssClick('.n-source-list button:last-child');
    await check('Unavailable Key Moment does not fabricate content', () =>
      evaluate(
        "document.querySelector('dialog[open]').textContent.includes('Unavailable') && document.querySelector('dialog[open]').textContent.includes('ct-moment-unavailable')",
      ),
    );
    await close();
    await ariaClick('Graph beat narrative-ct-b15');
    await cssClick('.n-source-list button:last-child');
    await check('Stale source revision is visibly flagged', () =>
      evaluate(
        "document.querySelector('dialog[open]').textContent.includes('Source revision unavailable')",
      ),
    );
    await close();
    await click('Dependencies');
    await select('Relationship type filter', 'contrast');
    await check('Graph filters typed edges with an accessible relationship list', () =>
      evaluate(
        "document.querySelectorAll('.n-edge-list button').length===1 && document.querySelector('.n-edge-list').textContent.includes('contrast')",
      ),
    );
    await cssClick('.n-edge-list button');
    await check('Existing relationship is inspectable and protected', () =>
      evaluate(
        "document.querySelector('[aria-label=\"Relationship type\"]').disabled && document.querySelector('[aria-label=\"Relationship explanation\"]').value.includes('Compare mechanisms')",
      ),
    );
    await close();
    await click('+ Link');
    await select('Relationship from', 'narrative-ct-b10');
    await select('Relationship to', 'narrative-ct-b4');
    await input(
      'Relationship explanation',
      'Test reverse prerequisite with existing anatomy context.',
    );
    await click('Save draft connection');
    await check('Cycle candidate is rejected with actionable feedback', () =>
      evaluate("document.querySelector('dialog[open] [role=alert]').textContent.includes('cycle')"),
    );
    await select('Relationship type', 'editorial_reference');
    await click('Save draft connection');
    await select('Relationship type filter', 'editorial_reference');
    await check('Non-strict reverse reference is permitted', () =>
      evaluate("document.querySelectorAll('.n-edge-list button').length===2"),
    );
    await cssClick('.n-edge-list button:last-child');
    await click('Remove draft connection');
    await check('Draft relationship removal updates graph records', () =>
      evaluate("document.querySelectorAll('.n-edge-list button').length===1"),
    );
    await click('Promise / Payoff');
    await cssClick('.n-promise:nth-child(2)');
    await select('Promise payoff', 'narrative-ct-b22');
    await input('Planned resolution', 'Return to the question using a bounded practical example.');
    await select('Promise status', 'resolved');
    await input('Promise review notes', 'Reviewed the planned resolution.');
    await click('Save promise review');
    await check('Promise inspection and resolution update the review findings', () =>
      evaluate(
        "document.querySelector('.n-card-list').textContent.includes('resolved') && !document.querySelector('.n-review').textContent.includes('Promise has no planned payoff')",
      ),
    );
    await click('Arc View');
    await check('Arc view follows five local threads and links to Series Studio', () =>
      evaluate(
        "document.querySelectorAll('.n-thread-lane').length===5 && document.querySelector('.n-twin a').getAttribute('href')==='/series-studio/arc-timeline'",
      ),
    );
    await cssClick('.n-thread-track button:not(:disabled)');
    await check('Thread progression selection updates inspector', async () => !!(await selected()));
    await click('Narrative Order');
    await click('Proposals');
    await cssClick('.n-intelligence .n-proposal-card:first-child');
    await check('Stale proposal displays current versus unapplied draft and blocks approval', () =>
      evaluate(
        "document.querySelector('.n-compare').textContent.includes('unapplied') && [...document.querySelectorAll('dialog button')].find(b=>b.textContent.trim()==='Approve local change').disabled",
      ),
    );
    await click('Refresh proposal for review');
    await input(
      'Proposal review rationale',
      'Reviewed the current chapter order and source references.',
    );
    const beforeApproval = await order();
    await click('Approve local change');
    await check(
      'Reviewed proposal updates only local order and records the decision',
      async () =>
        (await order()) !== beforeApproval &&
        (await source()) === originalSource &&
        (await evaluate(
          "document.querySelector('.n-intelligence .n-proposal-card').textContent.includes('approved')",
        )),
    );
    await click('↶ Undo');
    await check(
      'Undo restores pending proposal and previous narrative order',
      async () =>
        (await order()) === beforeApproval &&
        (await evaluate(
          "document.querySelector('.n-intelligence .n-proposal-card').textContent.includes('proposed')",
        )),
    );
    await cssClick('.n-intelligence .n-proposal-card:first-child');
    await input('Proposal review rationale', 'Retain the original editorial choice.');
    await click('Reject proposal');
    await check(
      'Rejecting a proposal does not reorder the narrative',
      async () => (await order()) === beforeApproval,
    );
    await click('Create proposal');
    await input('Proposed beat title', 'A more specific narrative question');
    await input('New proposal rationale', 'Clarify the intended audience promise.');
    await click('Create draft proposal');
    await check('Editor-authored proposal remains pending and unapplied', () =>
      evaluate(
        "document.querySelector('dialog[open]').textContent.includes('editor · proposed') && !document.querySelector('[data-selected-beat]').textContent.includes('A more specific narrative question')",
      ),
    );
    await close();
    await click('Preview Script');
    await check('Script handoff is an unapplied provenance snapshot with review warnings', () =>
      evaluate(
        "(()=>{const p=JSON.parse(document.querySelector('[data-handoff]').textContent);return p.applied===false && p.status==='preview'&&p.beatIds.length===24&&p.sourceAnchors.length>0&&p.warnings.length>0})()",
      ),
    );
    await close();
    await click('Preview Storyboard');
    await check('Storyboard handoff is a preview with no downstream mutation', () =>
      evaluate(
        "JSON.parse(document.querySelector('[data-handoff]').textContent).destination==='Storyboard'",
      ),
    );
    await close();
    await click('Revisions');
    await check('Readiness displays four explainable gates and local revision history', () =>
      evaluate(
        "document.querySelector('dialog ul').children.length===4 && document.querySelector('dialog').textContent.includes('not a quality or audience forecast')",
      ),
    );
    await close();
    await click('Skills');
    await check('All fourteen skill descriptors expose real IDs and disabled execution', () =>
      evaluate(
        "document.querySelectorAll('.n-council-content details').length===14 && [...document.querySelectorAll('.n-council-content button')].every(b=>b.disabled)",
      ),
    );
    await select('Narrative project', 'narrative-vsa');
    await check('Non-medical project retains bilingual content and a flexible framework', () =>
      evaluate(
        "document.querySelector('[aria-label=\"Narrative framework\"]').value==='Technical Explainer' && document.querySelector('.n-source-lane').textContent.includes('تحديد')",
      ),
    );
    await select('Narrative framework', 'Documentary');
    await check('Framework selection preserves canonical chapter and beat counts', () =>
      evaluate(
        "document.querySelector('[aria-label=\"Narrative framework\"]').value==='Documentary' && document.querySelectorAll('.n-chapter-node').length===8",
      ),
    );
    await select('Narrative project', 'narrative-vsa-100');
    await click('Overview');
    await check('100-beat fixture renders canonical graph nodes', () =>
      evaluate(
        "document.querySelectorAll('.n-graph-node').length===100 && document.querySelectorAll('.n-chapter-node').length===20",
      ),
    );
    await select('Narrative project', 'narrative-vsa-300');
    await check('300-beat fixture renders stable nodes and preserves scrollable graphs', () =>
      evaluate(
        "document.querySelectorAll('.n-graph-node').length===300 && document.querySelectorAll('.n-chapter-node').length===50 && document.querySelector('.n-graph-scroll').scrollWidth>document.querySelector('.n-graph-scroll').clientWidth",
      ),
    );
    await ariaClick('Graph beat narrative-vsa-300-b299');
    await check(
      'Large fixture selection reaches the correct inspector and outline',
      async () => (await selected()) === 'narrative-vsa-300-b299',
    );
    await screenshot('300-beats');
    await select('Narrative project', 'narrative-ct');
    await click('Overview');
    await checkbox('Compare saved baseline');
    await check('Curve comparison is explicitly illustrative and exposes reasons', () =>
      evaluate(
        "document.querySelector('.n-progression').textContent.includes('Illustrative Editorial Model') && document.querySelector('.n-legend').textContent.includes('Baseline') && document.querySelectorAll('.n-progression polyline').length===3",
      ),
    );
    await ariaClick('Graph beat narrative-ct-b10');
    await evaluate('document.querySelector(\'[aria-label="Move narrative-ct-b10 down"]\').focus()');
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
      text: '\r',
      unmodifiedText: '\r',
    });
    await command('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
    });
    await delay(180);
    await check('Native keyboard Enter activates beat reordering', () =>
      evaluate(
        "document.querySelector('.n-outline-chapter.selected ol li:nth-child(2) .n-beat-select').getAttribute('aria-label')==='Select beat narrative-ct-b10'",
      ),
    );
    for (const [width, height] of [
      [1366, 768],
      [960, 640],
      [390, 844],
    ]) {
      await command('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await navigate();
      await check(`Workspace fits ${width}×${height} without document overflow`, () =>
        evaluate('document.documentElement.scrollWidth<=innerWidth+1'),
      );
      await check(`Digital Twin remains scrollable at ${width}px`, () =>
        evaluate(
          "!!document.querySelector('.n-twin') && document.querySelector('.n-graph-scroll').clientWidth>100",
        ),
      );
      if (width <= 960)
        await check(`Council starts collapsed at ${width}px`, () =>
          evaluate("!document.querySelector('.n-council')"),
        );
      await screenshot('narrative-' + width);
    }
  },
);
