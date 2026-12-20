import { browserSuite } from './workspace-browser-harness.mjs';
await browserSuite(
  {
    name: 'growth-playbooks-v5',
    version: 'composer',
    route: '/strategy/growth-monetization',
    selector: '.strat[data-ready="true"]',
    port: 5262,
    debugPort: 9362,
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
    cssClick,
  }) => {
    await navigate();
    const has = (word) =>
      evaluate('document.body.innerText.includes(' + JSON.stringify(word) + ')');
    await click('Growth Playbooks');
    await check('Contextual composer', () => has('Audience Loyalty Sprint'));
    for (const [width, height] of [
      [1920, 1080],
      [1672, 1180],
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
      await screenshot('composer-' + width);
      await check('Fits ' + width, () =>
        evaluate(
          'document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll(".st-panel")].every(x=>x.scrollWidth<=x.clientWidth+1)',
        ),
      );
    }
    await click('Intervention Inspector');
    await check('Narrow inspector', () => evaluate('!!document.querySelector("dialog[open]")'));
    await click('Close');
    await command('Emulation.setDeviceMetricsOverride', {
      width: 1600,
      height: 980,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(320);
    await click('Map');
    await check('Read-only dependency graph', () =>
      evaluate('!!document.querySelector(".gp-graph svg path[marker-end]")'),
    );
    await screenshot('relationships');
    await click('Sequence');
    await click('Delta & paths');
    await check('Conditional choices', () => has('Reduce scope'));
    await click('Close');
    await cssClick('.gp-top aside:last-child header button');
    await input('Requested hours', '14');
    await click('Save new revision');
    await check('14h request against 12h blocked', () =>
      has('exceeds or lacks a valid 12h allocation'),
    );
    await click('Undo');
    await check('Draft undo restores original envelope', () => has('GP-014 v1 · Draft'));
    await cssClick('.gp-top aside:last-child header button');
    await input('Local adaptation', 'Limit the example to an introductory lesson.');
    await click('Save new revision');
    await check('New local context', () => has('Requires local validation'));
    await click('Resolve capabilities');
    await click('Propose human alternative');
    await click('Baseline & protocol');
    await check('Missing baseline visible', () => has('Baseline unknown'));
    await click('Request protocol design');
    await click('Submit simulated request');
    await check('Duplicate blocked', () => has('Identical request'));
    await ariaClick('Protocol design Rejected');
    await click('Close');
    await click('Review plan');
    await click('Load reviewed receipts');
    await input('Human review note', 'Check scope and owner.');
    await click('Submit intervention');
    await click('Review plan');
    await input('Human review note', 'Approve bounded pilot.');
    await click('Approve exact revision');
    await check('Approved revision', () => has('10 / 10 required'));
    await screenshot('approved');
    await click('Advance 8 days');
    await check('Expired receipts block an approved revision', () =>
      has('Approval recorded · Deployment blocked'),
    );
    await click('Review plan');
    await click('Load reviewed receipts');
    await click('Close');
    await check('Fresh scoped receipts restore eligibility', () => has('10 / 10 required'));
    await click('History · 4');
    await check('Revision differences visible', () => has('Changes since GP-014'));
    await click('Close');
    await click('Handoffs (1)');
    for (const step of ['S1', 'S3', 'S4', 'S5', 'S6']) {
      await select('Deployment step', step);
      await click('Submit simulated request');
      for (const state of ['Accepted', 'In progress', 'Completed'])
        await ariaClick(step + ' ' + state);
    }
    await click('Close');
    await click('Outcomes');
    await check('Execution separate from evaluation', () => has('Awaiting evidence'));
    await click('Load simulated result');
    await check('Inconclusive review', () => has('Inconclusive'));
    await click('Record proposal');
    await click('Preview Learning candidate');
    await check('Reviewed candidate', () => has('Confounders'));
    await click('Submit simulated request');
    await ariaClick('Learning Accepted');
    await click('Close');
    await click('Outcomes');
    await select('Disposition', 'Close');
    await click('Confirm local closure');
    await check(
      'Closure preserves Learning handoff',
      async () => (await has('Archived')) && (await has('receiving teams')),
    );
    await click('Close');
    await click('+ Draft');
    await click('Create promise draft · CP-03@r1');
    await check('Second pilot', () => has('GP-015'));
    await click('Resolve capabilities');
    await click('Propose human alternative');
    await click('Review plan');
    await click('Load reviewed receipts');
    await input('Human review note', 'Verify the opening.');
    await click('Submit intervention');
    await click('Review plan');
    await input('Human review note', 'One reviewed opening only.');
    await click('Approve exact revision');
    await check('Packaging pilot approved', () => has('10 / 10 required'));
    await click('Handoffs (0)');
    await check('Packaging brief', () => has('Pre-Production · Packaging brief'));
    await click('Submit simulated request');
    await ariaClick('S3 Accepted');
    await ariaClick('S3 Cancellation requested');
    await check('Pending cancellation retained', () => has('Cancellation requested'));
    await ariaClick('S3 Cancellation accepted');
    await ariaClick('S3 Cancelled');
    await check('Confirmed cancellation', () => has('Cancelled'));
    await click('Close');
    await click('+ Draft');
    await cssClick('dialog a[href*="playbook="]');
    await delay(1600);
    await check('Learning reference opens in Analyze', () =>
      has('LR-118 · Connected lesson paths'),
    );
  },
);
