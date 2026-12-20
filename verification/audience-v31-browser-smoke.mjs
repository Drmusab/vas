import { browserSuite } from './workspace-browser-harness.mjs';
await browserSuite(
  {
    name: 'audience-v31',
    version: 'community',
    route: '/channels/audience',
    selector: '.aud31[data-ready="true"]',
    port: 5257,
    debugPort: 9357,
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
    const event = (v) => select('Simulate event', v);
    const response = () => click('Review response');
    const choose = (id) => ariaClick(id + ' YouTube Comment');
    const approve = async () => {
      await click('Approve draft');
      await click('Authorize manual handoff');
    };
    const packet = async () => {
      await checkbox('I reviewed context, permitted use, redaction and destination.');
      await click('Create feedback packet');
      await click('Stage handoff');
    };
    const size = async (width, height) => {
      await command('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await delay(300);
    };
    await check(
      'Published Short pinned',
      async () => (await has('RP-002@r1')) && (await has('Is context the same as memory?')),
    );
    for (const [width, height] of [
      [1920, 1080],
      [1440, 900],
      [1280, 800],
      [960, 640],
    ]) {
      await size(width, height);
      await screenshot('board-' + width);
      await check(width + ' layout', () =>
        evaluate(
          'document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll(".au-card")].every(x=>x.scrollWidth<=x.clientWidth+1)',
        ),
      );
    }
    await size(1440, 900);
    await command('Emulation.setFocusEmulationEnabled', { enabled: true });
    await evaluate("document.querySelector('.au-tabs button:nth-child(4)').focus()");
    await check('Keyboard focus reaches mode selector', () =>
      evaluate('document.activeElement.textContent.trim()==="Content Context"'),
    );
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
    await check('Keyboard opens published source context', () => has('Published wording'));
    await click('Community Focus');
    await input('Search conversations', 'zzz-zero');
    await check('Empty queue', () => has('No interaction selected'));
    await click('Show all imports');
    await choose('INT-041');
    await click('Use description');
    await response();
    await approve();
    await check('Manual receipt eligible', () => has('Manual rehearsal eligible'));
    await event('Reply');
    await check('New reply stales review', () => has('Stale review'));
    await approve();
    await click('Simulate lost response');
    await check('Unknown prevents retry', () => has('Unknown outcome'));
    await select('Response mode', 'Direct');
    await check(
      'Route cannot bypass lock',
      async () => (await has('Unknown outcome')) && (await has('No direct reply grant')),
    );
    await click('Confirmed absent');
    await check('Negative reconciliation retained', () => has('Absent'));
    await select('Response mode', 'Manual');
    await approve();
    await click('Simulate manual receipt');
    await check('Simulated receipt', () => has('DEMO-REPLY-ACT-2'));
    await click('Community Focus');
    await choose('INT-043');
    await check('Explicit time out of bounds', () => has('Outside published duration'));
    await click('Feedback Bridge');
    await packet();
    await click('Simulate acceptance');
    await check('Acceptance pending', () => has('Investigation pending'));
    await click('Record reviewed reference · META-ST024-YTS-r1');
    await click('Prepare follow-up');
    await check('Unsent follow-up', () => has('Follow-up Draft'));
    await click('Community Focus');
    await ariaClick('INT-048 Instagram DM');
    await check('Concealed private detail', async () => !(await has('Demo Noor')));
    await click('Feedback Bridge');
    await packet();
    await check(
      'Redacted routing',
      async () => (await has('Redacted excerpt only')) && !(await has('Demo Noor')),
    );
    await event('Expire retention');
    await check(
      'Withdrawal',
      async () => (await has('Invalidated')) && !(await has('practical example of retrieval')),
    );
    await click('Community Focus');
    await ariaClick('INT-046 X Mention');
    await click('Moderation Review');
    await checkbox('Preview all public items');
    await check('Broad rule protection', () => has('Broad rule blocked'));
    await event('Fail refresh');
    await check('Failed refresh', () => has('last good sample preserved'));
    await click('Community Focus');
    await select('Channels workspace', 'ws-empty-channels');
    await check(
      'Workspace isolation',
      async () => (await has('No interaction selected')) && !(await has('INT-041')),
    );
    await click('Native Signals');
    await check(
      'No demo rates in empty workspace',
      async () => (await has('No native metric snapshots')) && !(await has('240 / 8,000')),
    );
    await select('Channels workspace', 'ws-ai-learning-demo');
    await check('Local state survives navigation', () => has('Refresh failed'));
    await click('Native Signals');
    await check('Metric comparability preserved', () => has('3% (240 / 8,000)'));
  },
);
