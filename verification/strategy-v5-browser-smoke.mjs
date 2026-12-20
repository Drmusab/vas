import { browserSuite } from './workspace-browser-harness.mjs';
await browserSuite(
  {
    name: 'strategy-v5',
    version: 'decisions',
    route: '/strategy',
    selector: '.strat[data-ready="true"]',
    port: 5260,
    debugPort: 9360,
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
      evaluate('document.body.innerText.includes(' + JSON.stringify(word) + ')');
    const layout = () =>
      evaluate(
        'document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll(".st-panel")].every(x=>x.scrollWidth<=x.clientWidth+1)',
      );
    const path = async (slug) => {
      await cssClick('a[href="/strategy/' + slug + '"]');
      await delay(650);
    };
    async function sizes(view) {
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
        await delay(330);
        await check(view + ' fits ' + width, layout);
        await screenshot(view + '-' + width);
      }
    }
    await check('Legacy URL opens canonical doctrine', () =>
      evaluate("location.pathname==='/strategy/doctrine-positioning'"),
    );
    await sizes('doctrine');
    await click('Strategy Context');
    await check('Context drawer accessible', () => has('Strategic Skills'));
    await click('Close');
    await ariaClick('Edit Identity');
    await evaluate(
      "(()=>{const el=document.querySelector('dialog textarea');el.value='Use examples in every lesson.';el.dispatchEvent(new Event('input',{bubbles:true}))})()",
    );
    await click('Keep draft & close');
    await click('Undo');
    await click('Redo');
    await ariaClick('Edit Identity');
    await check('Draft survives undo and redo', () =>
      evaluate("document.querySelector('dialog textarea').value==='Use examples in every lesson.'"),
    );
    await click('Keep draft & close');
    await path('growth-monetization');
    await click('Load reviewed observation');
    await input('Search decision queue', 'OBJ-1');
    await check('Search narrows the queue to one objective', () =>
      evaluate('document.querySelectorAll(".st-queue").length===1'),
    );
    await click('Clear filters');
    await select('Filter by Priority', 'Low');
    await check('Priority filter narrows the queue', () =>
      evaluate('document.querySelectorAll(".st-queue").length===2'),
    );
    await click('Clear filters');
    await sizes('command');
    await click('Inspect evidence →');
    await check('Audience context remains pending', () => has('2 pending comments'));
    await check('Seven internal assessment views', () =>
      evaluate('document.querySelectorAll(".st-metric").length===7'),
    );
    await cssClick('.st-metric:nth-of-type(6)');
    await input('Metadata tags', 'memory, memory, viral');
    await check('Tags Inspector validates duplicates', () => has('Duplicate'));
    await cssClick('.st-metric:nth-of-type(5)');
    await check('Returning audience stays unknown', () => has('Returning viewers · Unknown'));
    await click('Draft hypothesis');
    await click('Reject hypothesis');
    await check('Rejection logged', () => has('1 rejected hypotheses'));
    await click('Draft hypothesis');
    await click('Review hypothesis');
    await click('Accept for testing');
    await select('Packaging', 'Exaggerated');
    await check('Editorial conflict blocks approval', () => has('Use a precise, accurate promise'));
    await select('Packaging', 'Accurate');
    await cssClick('.st-settings summary');
    await checkbox('Fail optional skill');
    await check('Failed optional simulation stays visible', () => has('Optional gap'));
    await checkbox('I reviewed limitations, risks and economic assumptions');
    await check('Playbook fits minimum window', layout);
    await click('Submit for review');
    await click('Approve decision');
    await check('Decision pinned', () => has('DEC-'));
    await select('Share evidence', 'Unknown');
    await check('Unknown permission blocks handoff', () => has('Sharing permission is missing'));
    await select('Share evidence', 'Allowed');
    await click('Prepare handoff');
    await check('Series brief prepared', () => has('Develop a series direction'));
    await select('Receiving module', 'Analyze / Experiments');
    for (const name of [
      'Prepare handoff',
      'Review handoff',
      'Mark ready',
      'Simulate handoff',
      'Simulate acceptance',
    ])
      await click(name);
    await select('Reviewed result', 'supported');
    await click('Load reviewed outcome');
    await click('Continue');
    await check('Reviewed outcome used', () => has('Continue recorded'));
    await evaluate('document.querySelector(".strat .st-columns").scrollIntoView()');
    await delay(250);
    await screenshot('outcome');
    await click('Monetization & Economics');
    await check('Negative economic scenario', () => has('-353'));
    await input('Assumed RPM', '');
    await check('Missing RPM stays unknown', () => has('Eligible views or RPM unavailable'));
    await click('Undo');
    await check('Economics fits minimum window', layout);
    await screenshot('economics-960');
    await path('doctrine-positioning');
    await ariaClick('Edit Identity');
    await click('Review changes');
    await click('Approve doctrine');
    await check('Doctrine approved', () => has('DOC v2'));
    await path('growth-monetization');
    await check('Doctrine revision requires renewed review', () => has('Reassessment required'));
    await select('Strategy channel', 'CHN-YT-SHORTS');
    await check('Channel isolation', async () => !(await has('DEC-')) && (await has('DOC v1')));
    await select('Strategy workspace', 'ws-empty-channels');
    await check('Empty scope safe', () => has('No accessible YouTube channels'));
  },
);
