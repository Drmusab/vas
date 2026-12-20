import { browserSuite } from './workspace-browser-harness.mjs';
await browserSuite(
  {
    name: 'publishing-v30',
    version: 'board',
    route: '/channels/publishing',
    selector: '.pub30[data-ready="true"]',
    port: 5256,
    debugPort: 9356,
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
    cssClick,
    delay,
    screenshot,
  }) => {
    await navigate();
    const has = (word) =>
      evaluate('document.body.innerText.includes(' + JSON.stringify(word) + ')');
    const count = () => evaluate("document.querySelectorAll('.pub-release').length");
    await check(
      'Seven pinned rehearsal packages',
      async () => (await count()) === 7 && (await has('RP-001@r1')) && (await has('6 locked')),
    );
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
      await delay(320);
      await screenshot('publishing-' + width);
      await check(width + ' fits viewport', () =>
        evaluate('document.documentElement.scrollWidth<=innerWidth'),
      );
    }
    await command('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cssClick('#navigation-channels a[href="/channels/distribution"]');
    await delay(700);
    await click('Approve DST-024@v2 for Intent Prep');
    await click('Prepare Distribution Intent');
    await cssClick('#navigation-channels a[href="/channels/publishing"]');
    await delay(650);
    await click('New Release Package');
    await check('Distribution handoff available in the same workspace', () =>
      has('Reviewed handoff'),
    );
    await click('Compile draft');
    await check(
      'Intake is held by Calendar and needs fresh approval',
      async () =>
        (await has('DINT-DB-001')) && (await has('Not requested')) && (await has('CAL-EVT-204')),
    );
    await select('Release batch', 'REL-024');
    await command('Emulation.setDeviceMetricsOverride', {
      width: 960,
      height: 640,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(200);
    await click('List');
    await check('List has seven rows', () =>
      evaluate("document.querySelectorAll('.pub-control tbody tr').length===7"),
    );
    await click('Timeline');
    await check('Read-only timeline', () => has('Read-only Calendar'));
    await click('Board');
    await input('Search publishing', 'RP-007');
    await check('Search narrows the board', async () => (await count()) === 1);
    await input('Search publishing', '');
    await ariaClick('Inspect RP-007');
    await click('Verification');
    await check('Unknown outcome blocks fallback', () => has('manual fallback locked'));
    await click('Simulate matching observation');
    await check(
      'Missing caption prevents complete proof',
      async () => (await has('Insufficient evidence')) && (await has('SYN-RP-007')),
    );
    await click('Release Board');
    await ariaClick('Inspect RP-002');
    await click('Verification');
    await click('Simulate mismatch');
    await check('Visibility mismatch exposed', () => has('Discrepancy'));
    await click('Release Board');
    await ariaClick('Inspect RP-001');
    await click('Delivery');
    await click('Request cancellation');
    await click('Simulate completion');
    await check('Late completion preserved', () => has('Completion arrived after cancellation'));
    await click('New Release Package');
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Escape',
      code: 'Escape',
      windowsVirtualKeyCode: 27,
    });
    await delay(180);
    await check('Keyboard dismisses dialog', () =>
      evaluate("!document.querySelector('dialog[open]')"),
    );
    await click('New Release Package');
    await click('Confirm new occurrence');
    await check('Draft from approved synthetic redistribution', () => has('Draft created'));
    await select('Delivery route', 'manual');
    await click('Lock revision');
    await click('Approval Review');
    await click('Simulate publish authorization');
    await click('Delivery');
    await click('Prepare manual handoff');
    const manifest = await evaluate(`(async()=>{
      const original = HTMLAnchorElement.prototype.click
      let url
      try{
        HTMLAnchorElement.prototype.click=function(){url=this.href}
        document.querySelectorAll('.pub30 button').forEach(b=>{if(b.textContent.trim()==='Export manifest') b.click()})
        return await (await fetch(url)).json()
      }finally{HTMLAnchorElement.prototype.click=original}
    })()`);
    await check(
      'Downloaded manifest lists references and missing files only',
      async () =>
        manifest.simulation &&
        manifest.locked &&
        manifest.missingFiles.length > 0 &&
        manifest.available.length === 1 &&
        manifest.available[0] === 'release-manifest.json',
    );
    await click('Acknowledge handoff');
    await input(
      'Reported channel ID',
      await evaluate('document.querySelector(\'[aria-label="Reported channel ID"]\').placeholder'),
    );
    await input('Supporting reference', 'USER-REHEARSAL');
    await checkbox('I attest to this simulated completion');
    await click('Record manual confirmation');
    await click('Verification');
    await check(
      'Manual attestation does not grant platform verification',
      async () => (await has('User confirmed')) && !(await has('Analyze handoff')),
    );
    await click('Simulate matching observation');
    await check(
      'Synthetic observation enables Analyze reference',
      async () => (await has('Matched and linked')) && (await has('Analyze handoff')),
    );
    await click('New Release Package');
    await click('Confirm new occurrence');
    await select('Draft visibility', 'unlisted');
    await delay(350);
    await click('Undo');
    await check('Undo restores visibility', () =>
      evaluate("document.querySelector('fieldset select').value==='public'"),
    );
    await click('Redo');
    await check('Redo restores changed draft', () =>
      evaluate("document.querySelector('fieldset select').value==='unlisted'"),
    );
    await click('Lock revision');
    await click('Approval Review');
    await click('Simulate publish authorization');
    await click('Delivery');
    await click('Simulate dispatch');
    await click('Simulate response loss');
    await check('Lost response disables a second claim', () => has('manual fallback locked'));
    await click('Release Board');
    await ariaClick('Inspect RP-005');
    await click('Preflight');
    await click('Load partial thread fixture');
    await click('Verification');
    await check('Missing fourth post holds the fifth', () => has('Post 5 · Hold for prior post'));
    await click('Simulate finding existing post');
    await check('Linked fourth post does not authorize the fifth', () =>
      has('Post 5 · Review authorization'),
    );
    await click('Release Board');
    await ariaClick('Inspect RP-002');
    await click('Correction');
    const changeText = async (label, value) => {
      await input(label, value);
      await evaluate(
        'document.querySelector(\'[aria-label="' +
          label +
          '"]\').dispatchEvent(new Event("change",{bubbles:true}))',
      );
      await delay(160);
    };
    await changeText('Trigger and evidence', 'Visibility mismatch');
    await changeText(
      'Proposed change',
      'التحقق من النشر '.repeat(25) + 'Review unlisted visibility',
    );
    await click('Prepare correction proposal');
    await click('Review for separate authorization');
    await click('Undo');
    await check(
      'Undo preserves reviewed corrections and mixed-language layout',
      async () =>
        (await has('Reviewed')) &&
        (await evaluate('document.documentElement.scrollWidth<=innerWidth')),
    );
    await click('Release Board');
    await ariaClick('Inspect RP-001');
    await click('New draft revision');
    await select('Draft visibility', 'unlisted');
    await check(
      'Material edit invalidates old authorization',
      async () => (await has('Revision mismatch')) && (await has('RP-001@r2')),
    );
    await click('Verification');
    await check(
      'Old proof cannot verify the new draft',
      async () => (await has('Prior revision verified')) && !(await has('Analyze handoff')),
    );
    await click('Release Assembly');
    await click('Discard draft');
    await click('Verification');
    await check('Pinned release and proof recover after discarding the draft', () =>
      has('Analyze handoff'),
    );
    await select('Channels workspace', 'ws-medical-media');
    await check('Workspace does not expose demo releases', async () => !(await has('RP-001@r1')));
  },
);
