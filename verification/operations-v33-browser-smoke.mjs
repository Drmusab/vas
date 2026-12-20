import { browserSuite } from './workspace-browser-harness.mjs';
await browserSuite(
  {
    name: 'operations-v33',
    version: 'recovery',
    route: '/channels/operations',
    selector: '.ops33[data-ready="true"]',
    port: 5259,
    debugPort: 9359,
    height: 900,
  },
  async ({
    navigate,
    check,
    evaluate,
    click,
    ariaClick,
    select,
    input,
    command,
    screenshot,
    delay,
    checkbox,
    cssClick,
  }) => {
    await navigate();
    const has = (word) =>
      evaluate('document.querySelector(".ops33").innerText.includes(' + JSON.stringify(word) + ')');
    const fits = () =>
      evaluate(
        'document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll(".op-card")].every(x=>x.scrollWidth<=x.clientWidth+1)',
      );
    const choose = (value) => select('Active incident', value);
    for (const [width, height] of [
      [1920, 1080],
      [1440, 900],
      [1280, 800],
      [960, 640],
    ]) {
      await command('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await delay(310);
      await screenshot('board-' + width);
      if (width === 960) {
        await click('Evidence & reliability');
        await check('Narrow evidence drawer is modal', () =>
          evaluate('!!document.querySelector(".op-drawer:modal")'),
        );
      }
      await check(
        width + ' × ' + height + ' · all twelve panels with local scrolling',
        async () =>
          (await fits()) &&
          (await evaluate('document.querySelectorAll(".op-board .op-card").length===12')),
      );
    }
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Escape',
      code: 'Escape',
      windowsVirtualKeyCode: 27,
    });
    await command('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Escape',
      code: 'Escape',
      windowsVirtualKeyCode: 27,
    });
    await delay(200);
    await check('Escape closes the evidence drawer', () =>
      evaluate('!document.querySelector(".op-drawer")'),
    );
    await input('Search incidents', 'ZZ-UNKNOWN');
    await check('Empty search is recoverable', () => has('No incidents match'));
    await click('Clear filters');
    await ariaClick('Inspect Active incidents');
    await check('Queue drill-down and competing hypotheses', () => has('Provider-wide disruption'));
    await click('Command Center');
    await ariaClick('Inspect INC-4517');
    await cssClick('.op-event summary');
    await check('Timeline evidence opens locally', () => has('recorded'));
    await click('Inspect impact');
    await check('Independent work remains visible', () => has('Edit master'));
    await click('Review release consequences');
    await check('Owner review for manual fallback', () => has('Manual fallback'));
    await click('Capability Health');
    await ariaClick('CHN-IG-REELS publish Restricted');
    await check('Permission details for selected capability', () => has('Permission layers'));
    await click('Recovery');
    await click('Move to Contained');
    await click('Move to Remediating');
    await check('Approval is mandatory', () => has('Approve this proposal revision'));
    await click('Approve scoped plan');
    await click('Move to Remediating');
    await click('Start restore access');
    await click('Complete simulated step');
    await click('Issue limited read permit');
    await check('Scoped read permit has no release authority', () => has('Audience reads only'));
    await click('Start retry');
    await check('Lost response blocks retry', () => has('Reconciliation required'));
    await click('Open reconciliation');
    await screenshot('unknown-960');
    await click('Look up simulated receipt');
    await check(
      'No-effect receipt permits isolated retry',
      async () => (await has('Confirmed failure')) && (await has('Eligible · limited')),
    );
    await click('Return to recovery');
    await click('Start retry');
    await click('Complete simulated step');
    await click('Move to Verifying');
    await click('Record verification');
    await click('Close incident');
    await check('Closure blocked before observation window', () =>
      has('Mandatory checks outstanding'),
    );
    await click('Advance 15 minutes');
    await click('Record verification');
    await click('Close incident');
    await check(
      'Separate verification enables closure',
      async () => (await has('Verified closure')) && (await fits()),
    );
    await screenshot('closure-960');
    await click('Draft postmortem');
    await input('What worked', 'Scoped lookup');
    await input('What failed and blind spots', 'Receipt timeout');
    await input('Preventive action or regression test', 'Simulate the lost response');
    await click('Review postmortem');
    await click('Stage proposal');
    await check('Proposed regression preview only', () => has('Regression-test candidate'));
    await click('Record local review');
    await click('Schedule local follow-up');
    await screenshot('postmortem-960');
    await click('Recovery');
    await click('Simulate recurrence');
    await check('Reopening retains former verification', () => has('Reopened'));
    await click('Reconciliation');
    await choose('INC-FB-UNKNOWN-01');
    await click('Look up simulated receipt');
    await check('Matching Facebook receipt forbids resubmission', () => has('Do not resubmit'));
    await click('Incident Focus');
    await choose('INC-4519');
    await select('Peer incident', 'INC-4520');
    const ack = 'I reviewed the signal ownership and impact';
    await checkbox(ack);
    await click('Merge duplicate');
    await check('Reviewed duplicate retains identity', () => has('Cases grouped'));
    await checkbox(ack);
    await click('Split cases');
    await check('Signal ownership restored', () => has('Signals restored'));
    await choose('INC-4524');
    await click('Reliability');
    await check(
      'Unknown and unrecoverable windows remain visible',
      async () => (await has('Unrecoverable')) && (await fits()),
    );
    await click('Assign residual GAP-5');
    await check('Residual gap assigned without inventing observations', () =>
      has('Owner · Channel operations'),
    );
    await select('Channels workspace', 'ws-medical-media');
    await check(
      'Medical workspace isolates similar cases',
      async () => (await has('INC-MED-4517')) && !(await has('INC-4517')),
    );
    await select('Channels workspace', 'ws-empty-channels');
    await check('Unknown reliability for empty workspace', () => has('Reliability is unknown'));
    await select('Channels workspace', 'ws-ai-learning-demo');
    await ariaClick('Reset Operations demo');
    await click('Reset simulation');
    await check(
      'Explicit demo reset returns initial case',
      async () => (await has('INC-4517')) && (await has('Investigating')) && (await fits()),
    );
  },
);
