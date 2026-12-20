import { browserSuite } from './workspace-browser-harness.mjs';
await browserSuite(
  {
    name: 'growth-opportunities-v5',
    version: 'allocation',
    route: '/strategy/growth-monetization',
    selector: '.strat[data-ready="true"]',
    port: 5261,
    debugPort: 9361,
    height: 900,
  },
  async ({
    navigate,
    check,
    evaluate,
    click,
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
    async function resize(width, height) {
      await command('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await delay(300);
    }
    async function change(label, n) {
      await evaluate(
        `(()=>{const i=document.querySelector('input[aria-label="${label}"]');i.value=${n};i.dispatchEvent(new Event('change',{bubbles:true}));})()`,
      );
      await delay(200);
    }
    await click('Growth Opportunities');
    await check('Scoped allocation simulation', () => has('Headroom 0h'));
    for (const [w, h] of [
      [1920, 1080],
      [1440, 900],
      [1280, 800],
      [960, 640],
    ]) {
      await resize(w, h);
      await check('Fits ' + w + ' × ' + h, () =>
        evaluate(
          'document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll(".st-panel")].every(x=>x.scrollWidth<=x.clientWidth+1)',
        ),
      );
      await screenshot('allocation-' + w);
    }
    await click('Inspect request →');
    await check('Keyboard accessible inspector drawer', () =>
      evaluate(
        "!!document.querySelector('dialog[open]')&&document.querySelector('dialog').contains(document.activeElement)",
      ),
    );
    await click('Close');
    await resize(1440, 900);
    await cssClick('.go-inspector a[href^="/analyze/opportunities?growth="]');
    await delay(1000);
    await check('Analyze opens the selected scoped V16 revision', () =>
      has('OPP-021@r1 · Recurring educational series'),
    );
    await cssClick('section[aria-label="Referenced V16 opportunity"] a');
    await delay(700);
    await check('Strategy retains the selected opportunity after source inspection', () =>
      has('12h of 20h'),
    );
    await click('Coverage gaps');
    await check('Concentration view distinguishes lever and audience totals', () =>
      has('Primary lever'),
    );
    await click('Close');
    await cssClick('.go-matrix button[data-state="Candidate"]');
    await check('Inspect coverage links', () => has('eligible theses'));
    await click('Close');
    await click('Compare alternatives');
    await check('Publishing volume and evergreen alternatives compared', () =>
      has('Incremental contribution'),
    );
    await click('Close');
    await click('Edit selected thesis');
    await input('mechanism', 'Give each lesson a single continuation to review.');
    await click('Save thesis revision');
    await check('New thesis revision', () => has('TH-004 v2'));
    await change('TH-004 hours', 28);
    await check('Protected reserve refuses an additional eight hours', () =>
      has('Protected reserve short by 8h'),
    );
    await click('Undo');
    await check('Undo restores protected reserve', () => has('Headroom 0h'));
    await click('Redo');
    await check('Redo restores blocked draft', () => has('Allocation blocked'));
    await click('Undo');
    await change('Opportunity hours', 12);
    await check('Child allocation is nested', () => has('12h of 20h'));
    await click('History & drafts');
    await input('Alternative name', 'Pilot');
    await click('Save draft revision');
    await click('Close history');
    await click('Create proposal →');
    await click('Mark ready for review');
    await click('Submit to Growth Command Center');
    await check('Human review required', () => has('Growth commitment review'));
    await input('Decision rationale', 'Confirm scope first');
    await click('Return for revision');
    await check('Return creates no approval', () => has('No approved plan'));
    await click('Create proposal →');
    await click('Mark ready for review');
    await click('Submit to Growth Command Center');
    await input('Decision rationale', 'Authorize a bounded educational pilot');
    await screenshot('human-review');
    await click('Approve commitment');
    await click('Review handoff');
    await check('Packet is pinned to the pilot', () => has('Series Studio'));
    await click('Submit simulated handoff');
    await check('Packet reaches Growth Playbooks', () => has('Reviewed growth commitments'));
    await click('Start playbook draft');
    await check('Playbook editor consumes the approved brief', () => has('Playbook draft started'));
    await click('Growth Opportunities');
    await click('Review handoff');
    await check('Duplicate submissions disabled', () => has('Already handed off'));
    await click('not-supported');
    await check('Contradictory outcome requests reassessment', () =>
      has('Evidence expired or contradicted'),
    );
    await click('Close');
    await cssClick('details.st-settings summary');
    await click('Advance 31 days');
    await check('Reassessment banner', () => has('Review deadline reached'));
    await select('Strategy workspace', 'ws-medical-media');
    await click('Growth Opportunities');
    await check('No capacity transferred across scopes', () => has('Capacity unknown'));
  },
);
