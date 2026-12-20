import { browserSuite } from './workspace-browser-harness.mjs';
await browserSuite(
  {
    name: 'competitors-v32',
    version: 'observatory',
    route: '/channels/competitors',
    selector: '.cmp32[data-ready="true"]',
    port: 5258,
    debugPort: 9358,
    height: 900,
  },
  async ({
    navigate,
    command,
    evaluate,
    check,
    click,
    ariaClick,
    select,
    input,
    checkbox,
    delay,
    screenshot,
  }) => {
    await navigate();
    const has = (word) =>
      evaluate('document.body.innerText.includes(' + JSON.stringify(word) + ')');
    const size = async (width, height) => {
      await command('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await delay(310);
    };
    await check(
      'Fictional sample with public counts',
      async () =>
        (await has('FrameTheory Systems')) && (await has('3.10×')) && (await has('0.50×')),
    );
    for (const [width, height] of [
      [1920, 1080],
      [1440, 900],
      [1280, 800],
      [960, 640],
    ]) {
      await size(width, height);
      await screenshot('board-' + width);
      await check(width + ' fits page', () =>
        evaluate(
          'document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll(".cp-card")].every(x=>x.scrollWidth<=x.clientWidth+1)',
        ),
      );
    }
    await size(1440, 900);
    await command('Emulation.setFocusEmulationEnabled', { enabled: true });
    await evaluate("document.querySelector('.cp-modes button:nth-child(2)').focus()");
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      text: '\r',
      unmodifiedText: '\r',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
    });
    await command('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
    });
    await delay(200);
    await check('Keyboard opens registry dossier', () => has('Edit profile'));
    await click('Add competitor');
    await input('Competitor name', 'Example Channel');
    await input('External references', 'youtube:frametheory-demo');
    await input('Profile niche', 'AI systems');
    await input('Creative positioning', 'Detailed diagrams');
    await click('Save profile');
    await check('Duplicate offers existing identity', () => has('Identity already registered'));
    await click('Open existing identity');
    await click('Watch list');
    await select('Watchlist', 'Watch');
    await check('Watchlist narrowed', () => has('Competitor (1)'));
    await click('Clear filters');
    await click('Observatory');
    await click('All 6');
    await check('All advisor reasoning accessible', () => has('Seek a counterexample'));
    await click('Close');
    await click('Landscape');
    await ariaClick('Position FrameTheory Systems');
    await check('Atlas history', () => has('Atlas 1.0'));
    await click('Benchmarks');
    await click('Create cohort');
    await click('Freeze benchmark');
    await check('Frozen cohort', () => has('Frozen BEN-2'));
    await ariaClick('Inspect AGE-12');
    await check(
      'Age mismatch blocked',
      async () =>
        (await has('AGE-12 · Blocked · —')) && (await has('Outside the defined publication')),
    );
    await ariaClick('Inspect POLICY');
    await check('Policy denial', () => has('Source policy does not permit'));
    await click('Outliers');
    await ariaClick('Outlier OBS-01');
    await click('Inspect Failure-first explanation');
    await click('OBS-02 · A broken search loop · 0.50×');
    await check('Counterexample inspection', () => has('Inspect OBS-02'));
    await click('Extract mechanism');
    await input(
      'Adaptation and differentiation',
      'Hand drawn test of retrieval against a checklist',
    );
    await click('Undo');
    await click('Redo');
    await check('Redo adaptation', () =>
      evaluate(
        'document.querySelector("textarea[aria-label=\'Adaptation and differentiation\']").value.includes("checklist")',
      ),
    );
    await checkbox('Include LOCAL evidence to test the sharing restriction');
    const review = async () => {
      for (const item of [
        'Independent wording',
        'Original visual assets',
        'Distinct thumbnail',
        'Independent demonstration',
        'Asset permissions checked',
        'No borrowed branding',
        'Clear differentiation',
      ])
        await checkbox(item);
    };
    await review();
    await click('Build intelligence packet');
    await check(
      'Restricted reference prevents routing',
      async () =>
        (await has('LOCAL · source restricted')) &&
        (await evaluate(
          '[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Submit for review").disabled',
        )),
    );
    await click('Revise proposal');
    await checkbox('Include LOCAL evidence to test the sharing restriction');
    await review();
    await click('Build intelligence packet');
    await click('Submit for review');
    await click('Approve local packet');
    await click('Confirm simulated handoff');
    await check(
      'Experiment proposal staged once',
      async () =>
        (await has('Analyze → Experiments')) &&
        (await has('Simulated handoff')) &&
        !(await has('Confirm simulated handoff')),
    );
    await click('Simulate acceptance');
    await check('Receipt local', () => has('Accepted'));
    await click('Changes');
    await check(
      'Packaging comparison',
      async () => (await has('Before ·')) && (await has('After ·')),
    );
    await click('Mark change reviewed');
    await click('Whitespace');
    await ariaClick('Automation Demo Unknown');
    await check('Unknown supply stays unknown', () => has('Unknown observed'));
    await checkbox('Limit matrix to shareable observations');
    await ariaClick('AI agents Demo Zero observed');
    await click('Propose opportunity review');
    await check('Recalculated gap carries shareable sample', () => has('shareable subset'));
    await click('Evidence & Handoffs');
    await click('Test Private CTR Claim (Must Block)');
    await check('V27 private metric guard', () =>
      has('attempts to claim unsupported private competitor metric'),
    );
    await select('Channels workspace', 'ws-medical-media');
    await check(
      'Isolated medical fixtures',
      async () => (await has('Case Atlas')) && !(await has('FrameTheory Systems')),
    );
    await select('Channels workspace', 'ws-empty-channels');
    await check('Empty scope', () => has('No competitors in this workspace'));
    await select('Channels workspace', 'ws-ai-learning-demo');
    await check('Scoped packet preserved', () => has('Accepted'));
    await size(960, 640);
    for (const mode of [
      'Registry',
      'Landscape',
      'Benchmarks',
      'Outliers',
      'Patterns',
      'Changes',
      'Whitespace',
      'Creative Transfer',
      'Evidence & Handoffs',
    ]) {
      await click(mode);
      await check(mode + ' usable at 960 × 640', () =>
        evaluate(
          'document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll(".cp-card")].every(x=>x.scrollWidth<=x.clientWidth+1)',
        ),
      );
    }
    await click('Add competitor');
    await input('Competitor name', 'New Corner');
    await input('External references', 'youtube:@new-corner');
    await input('Profile niche', 'Teaching');
    await input('Creative positioning', 'Annotated experiments');
    await click('Save profile');
    await click('Edit profile');
    await input('Competitor name', 'New Corner Lab');
    await click('Save profile');
    await check('Profile revision saved', () => has('New Corner Lab · r2'));
    await click('Pause tracking');
    await check('Tracking paused', () => has('Track profile'));
    await click('Archive');
    await click('Confirm archive');
    await check('History retained on archive', () => has('Archived'));
    await ariaClick('Reset competitor demo');
    await click('Reset this demo');
    await check('Reproducible reset', async () => (await has('BEN-1')) && !(await has('BEN-2')));
  },
);
