import { browserSuite } from './workspace-browser-harness.mjs';
await browserSuite(
  {
    name: 'monetization-v5',
    version: 'portfolio',
    route: '/strategy/growth-monetization',
    selector: '.strat[data-ready="true"]',
    port: 5263,
    debugPort: 9363,
    height: 900,
  },
  async ({
    navigate,
    check,
    evaluate,
    click,
    cssClick,
    select,
    input,
    command,
    screenshot,
    delay,
  }) => {
    await navigate();
    const has = (word) =>
      evaluate('document.body.innerText.includes(' + JSON.stringify(word) + ')');

    await click('Monetization & Economics');
    const size = async (width, height) => {
      await command('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await delay(350);
    };
    await check(
      'December statement',
      async () => (await has('$42,300')) && (await has('$18,600')) && (await has('$23,700')),
    );
    for (const [width, height] of [
      [1920, 1080],
      [1672, 1320],
      [1440, 900],
      [1280, 800],
      [960, 640],
    ]) {
      await size(width, height);
      await screenshot('economics-' + width);
      await check('Fits ' + width, () =>
        evaluate(
          'document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll(".me-main .st-panel")].every(x=>x.scrollWidth<=x.clientWidth+1)',
        ),
      );
    }
    await click('Stress tests');
    await check(
      'Revenue shocks reconcile',
      async () => (await has('$37,440')) && (await has('$36,900')) && (await has('$32,040')),
    );
    await input('Change percent', '-50');
    await check('Custom sensitivity', () => has('$34,200'));
    await click('Close');
    await click('Decision inspector');
    await check('Compact review', () => has('Critical uncertainty'));
    await cssClick('dialog[open] .st-primary');
    await check('Compact inspector opens proposal editor', () => has('Save draft'));
    await click('Discard edits');
    await size(1672, 1120);
    await click('All costs');
    await check(
      'Modeled costs only',
      async () => (await has('Review and retries')) && (await has('$1,320')),
    );
    await click('Close');
    await click('Quality & leakage');
    await check(
      'Pack net bridge',
      async () => (await has('$7,200')) && (await has('$540')) && (await has('$360')),
    );
    await click('Close');
    await click('Product bridge');
    await check('Audience value', () => has('paywall'));
    await click('Close');
    await click('Expansion');
    await click('Compare revisions');
    await check('Scenario provenance', () => has('FIN-01 v1 → FIN-03 v1'));
    await click('Close');
    await click('Reset to base');
    await click('Edit assumptions');
    await select('Membership source', 'YT-MEMBERS');
    await click('Save scenario');
    await check('Invalid coverage retained for repair', () =>
      has('ambiguous or duplicate coverage'),
    );
    await select('Membership source', 'EXTERNAL-MEMBERS');
    await input('Digital products quantity', '181');
    await click('Save scenario');
    await check('Recalculated', () => has('$42,335'));
    await click('Undo');
    await check('Original preserved', () => has('$42,300'));
    await click('Redo');
    await click('Create proposal');
    await click('Save draft');
    await check(
      'Commitment and capacity',
      async () => (await has('$7,400')) && (await has('42 h')),
    );
    await click('Submit for review');
    await check('Human decision required', () => has('Human decision rationale'));
    await input('Economic review reason', 'Validate demand without offering the pack.');
    await click('Approve scope');
    await click('Review handoff');
    await click('Submit simulated request');
    await check('Idempotent request', () => has('Already proposed'));
    await click('Close');
    await click('Edit assumptions');
    await input('Digital products quantity', '200');
    await click('Save scenario');
    await click('Review handoff');
    await check('Changed inputs require review', () => has('Changed evidence or revision'));
    await click('Close');
    await click('Revise');
    await select('Request scope', 'Commercial pilot');
    await click('Save draft');
    await check('Commercial review blocked', () =>
      evaluate(
        "[...document.querySelectorAll('button')].some(e=>e.textContent.trim()==='Submit for review'&&e.disabled)",
      ),
    );
    await select('Demo evidence', 'Reviewed sample');
    await input('Cash limit USD', '7500');
    await input('Capacity hours', '42');
    await click('Revise');
    await click('Save draft');
    await click('Submit for review');
    await input('Economic review reason', 'Scoped planning only');
    await click('Approve scope');
    await click('Review handoff');
    await select('Economic destination', 'Growth Playbooks');
    await click('Submit simulated request');
    await check('Planning request only', () => has('Proposed locally'));
    await click('Close');
    await click('History');
    await check(
      'Review history',
      async () => (await has('Superseded')) && (await has('Demo strategy editor')),
    );
    await click('Close');
    await click('Edit assumptions');
    await input('Scenario title', 'Small trial');
    await click('Clone scenario');
    await check('Cloned revision', () => has('CUSTOM-'));
    await click('+ Model');
    await input('Model title', 'Workshop');
    await input('Additional value', 'A supervised debugging session');
    await click('Save candidate');
    await check('Candidate editor remains open', () =>
      evaluate('!!document.querySelector(\'dialog[open] input[aria-label="Workshop quantity"]\')'),
    );
    await check('New model excluded by default', () =>
      evaluate(
        "!document.querySelector('input[aria-label=\"Workshop quantity\"]').closest('.st-card').querySelector('input[type=checkbox]').checked",
      ),
    );
    await click('Discard edits');
    await click('Search & compare');
    await input('Find revenue', 'Workshop');
    await check('Find scoped draft', () => has('Excluded'));
    await cssClick('dialog[open] .me-line');
    await click('Prepare proposal');
    await check('Catalog passes selected model to editor', () =>
      evaluate(
        "document.querySelector('input[aria-label=\"Proposal title\"]').value==='Workshop pilot'",
      ),
    );
    await click('Discard edits');
    await select('Strategy channel', 'CHN-YT-SHORTS');
    await click('Monetization & Economics');
    await check(
      'Channel isolation',
      async () =>
        (await has('No scoped financial sample')) && !(await has('Premium Learning Pack')),
    );
    await select('Strategy workspace', 'ws-empty-channels');
    await check('Empty workspace', () => has('No accessible YouTube channels'));
  },
);
