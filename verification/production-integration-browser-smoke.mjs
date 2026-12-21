import { browserSuite } from './workspace-browser-harness.mjs';
await browserSuite(
  {
    name: 'production-integration',
    version: 'pp-ig-01',
    route: '/pre-production/script',
    selector: '.sc-workspace[data-hydrated="true"]',
    port: 5211,
    debugPort: 9258,
    height: 900,
  },
  async ({
    navigate,
    check,
    click,
    cssClick,
    select,
    input,
    evaluate,
    delay,
    command,
    screenshot,
  }) => {
    const verify = (name, expr) => check(name, () => evaluate(expr));
    async function wait(expr) {
      for (let i = 0; i < 100; i++) {
        if (await evaluate(expr)) return;
        await delay(100);
      }
      throw Error('Missing browser state: ' + expr);
    }
    async function sidebar(label, group = '') {
      if (group)
        await evaluate(
          `(()=>{const b=[...document.querySelectorAll('nav button')].find(b=>b.textContent.trim()===${JSON.stringify(group)});if(b?.getAttribute('aria-expanded')==='false')b.click()})()`,
        );
      await delay(100);
      await evaluate(
        `(()=>{const a=[...document.querySelectorAll('nav a')].find(a=>a.textContent.trim()===${JSON.stringify(label)});if(!a)throw Error('Missing sidebar link');a.click()})()`,
      );
      await delay(300);
    }
    async function openLinks() {
      await cssClick('.pp-links > summary');
      await wait("!!document.querySelector('.pp-review')");
    }
    async function chooseId(id) {
      await evaluate(
        `(()=>{const s=document.querySelector('[aria-label="Production source"]');const o=[...s.options].find(o=>o.text.startsWith(${JSON.stringify(id + ' ·')}));if(!o)throw Error('Missing source option');s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}));})()`,
      );
      await delay(120);
    }
    const bodyHas = (t) => `document.body.innerText.includes(${JSON.stringify(t)})`;
    async function apply() {
      await click('Preview reference handoff');
      await input('Handoff reviewer', 'Review editor');
      await click('Approve and apply locally');
      await wait(bodyHas('Applied locally'));
    }
    await navigate();
    await click('Workspace');
    await sidebar('Board', 'Ideas Lab');
    await wait("!!document.querySelector('.idea-card-main')");
    await cssClick('.idea-card-main');
    await cssClick('.approval-control input');
    await click('Research brief');
    await click('Preview research intake');
    await input('Idea brief reviewer', 'Ideas editor');
    await click('Approve research intake');
    await click('Open received questions');
    await wait(bodyHas('Questions received from Ideas Lab'));
    await verify(
      'Idea brief creates questions in the originating Research workspace',
      bodyHas('Reviewed by Ideas editor') +
        " && document.querySelector('[aria-label=\"Research workspace\"]').value==='medical-media'",
    );
    await select('Research workspace', 'vas-workspace');
    await verify(
      'Separate CT research projects retain independent records',
      '!' + bodyHas('Reviewed by Ideas editor'),
    );
    await select('Active research project', 'ct');
    await select('Research workspace', 'medical-media');
    await verify(
      'Switching workspaces restores the accepted brief and shell identity',
      bodyHas('Reviewed by Ideas editor') +
        " && document.querySelector('.workspace-context-label strong').textContent.trim()==='Medical Media'",
    );
    await select('Research workspace', 'vas-workspace');
    await verify(
      'Creative workspace restores its own selected CT project',
      "document.querySelector('[aria-label=\"Active research project\"]').value==='ct' && document.querySelector('.workspace-context-label strong').textContent.trim()==='VAS Creative Workspace'",
    );
    await sidebar('Script');
    await select('Script project', 'vsa');
    await openLinks();
    await chooseId('vsa-s1');
    await click('Preview reference handoff');
    await verify(
      'Named reviewer required before mutation',
      "[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Approve and apply locally').disabled",
    );
    await input('Handoff reviewer', 'Review editor');
    await click('Reject proposal');
    await verify(
      'Rejection leaves the selected block without an accepted reference',
      bodyHas('No linked production references') + ' && ' + bodyHas('Rejected'),
    );
    await apply();
    await verify('Reviewed Research source pins its exact snapshot', bodyHas('vsa-s1 @ vsa-s1-v1'));
    await cssClick('.pp-row a');
    await wait(
      "!!document.querySelector('.research-lab') && document.querySelector('.pp-reference-status')?.textContent.includes('vsa-s1-v1')",
    );
    await verify(
      'Deep link opens the Research source in its owner workspace',
      "location.pathname.endsWith('/sources-evidence') && document.querySelector('.pp-reference-status').textContent.startsWith('Current')",
    );
    await sidebar('Script');
    await openLinks();
    await verify(
      'Editing selection and receipt survive route navigation',
      bodyHas('vsa-s1-v1') +
        " && document.querySelector('[aria-label=\"Script project\"]').value==='vsa'",
    );
    await evaluate(
      "(()=>{const s=document.querySelector('.pp-review label select');s.selectedIndex=1;s.dispatchEvent(new Event('change',{bubbles:true}));})()",
    );
    await delay(100);
    await chooseId('narrative-vsa-b1');
    await apply();
    await verify(
      'Beat links to the selected Script section',
      bodyHas('Narrative Structure · narrative-vsa-b1'),
    );
    await select('Script project', 'ct');
    await verify(
      'Same block ID in another project has isolated editorial state',
      "!document.querySelector('.pp-review').innerText.includes('narrative-vsa-b1')",
    );
    await select('Script project', 'valley');
    await evaluate(
      "(()=>{const s=document.querySelector('.pp-review label select');s.selectedIndex=0;s.dispatchEvent(new Event('change',{bubbles:true}));})()",
    );
    await wait(bodyHas('Missing reference'));
    await verify(
      'Historical documentary citations keep an explicit missing-reference state',
      bodyHas('Missing reference'),
    );
    await sidebar('Storyboard');
    await openLinks();
    await chooseId('SB-045');
    await apply();
    await verify(
      'Approved script block accepted by the visual plan',
      bodyHas('SB-045 @ valley-v3@1'),
    );
    await sidebar('Shot List');
    await openLinks();
    await evaluate(
      "(()=>{const s=document.querySelector('[aria-label=\"Production source\"]');const o=[...s.options].find(o=>!o.text.includes('Needs review')&&!document.querySelector('.pp-review').querySelector('.pp-row')?.textContent.includes(o.text.split(' · ')[0])&&![...document.querySelectorAll('.pp-row')].some(r=>r.textContent.includes(o.text.split(' · ')[0])));if(!o)throw Error('No eligible additional panel');s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}));})()",
    );
    await delay(100);
    await apply();
    await verify(
      'A reviewed panel is pinned to the selected shot',
      bodyHas('SH-043') + ' && ' + bodyHas('Applied locally'),
    );
    await sidebar('Blueprint', 'Production Plan');
    await openLinks();
    await chooseId('SH-041');
    await apply();
    await verify(
      'Shot origin reaches the canonical requirement',
      bodyHas('Shot List · SH-041') + ' && ' + bodyHas('REQ-002'),
    );
    await click('Compile contract');
    await select('Compile package', 'WP-007');
    await click('Compile locally');
    await cssClick('[aria-label="Close blueprint dialog"]');
    await sidebar('Runway');
    await cssClick('.pp-transfer > summary');
    await click('Preview package intake');
    await input('Package reviewer', 'Producer');
    await click('Approve local intake');
    await verify(
      'Runway creates a separate scenario for the compiled work package',
      bodyHas('Applied locally') + ' && ' + bodyHas('WP-007'),
    );
    await command('Emulation.setDeviceMetricsOverride', {
      width: 960,
      height: 640,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(250);
    await verify(
      '960px workspace fits the desktop viewport',
      'document.documentElement.scrollWidth<=window.innerWidth+1',
    );
    await evaluate("document.querySelector('.pp-transfer summary').focus()");
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Enter',
      code: 'Enter',
      text: '\r',
      windowsVirtualKeyCode: 13,
    });
    await command('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
    });
    await delay(120);
    await verify(
      'Keyboard collapses the handoff inspector and retains focus',
      "!document.querySelector('.pp-transfer').open && document.activeElement?.tagName==='SUMMARY'",
    );
    await screenshot('runway-960');
    await command('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(200);
    await verify(
      'Receiving workspace displays the imported requirement and one new assignment',
      "document.querySelector('.rw-right').innerText.includes('REQ-009') && document.querySelectorAll('.rw-bar').length===1",
    );
    await click('Capacity & conflicts');
    await click('Inspect or import snapshot');
    await input(
      'Resource snapshot JSON',
      JSON.stringify({
        project: 'Restoring the Valley',
        revision: 'review-capacity-1',
        schemaVersion: 1,
        workspace: 'VAS',
        stale: false,
        rows: [
          {
            id: 'Editorial',
            title: 'Local editor',
            capacity: 1,
            calendar: 'Office',
            capabilities: ['Editorial'],
            bookings: [],
          },
        ],
      }),
    );
    await click('Use supplied capacity');
    await click('Inspect or import snapshot');
    await click('Review capacity change');
    await cssClick('[aria-label="Confirm schedule impact"]');
    await click('Apply to draft');
    await click('Review approval');
    await input('Schedule reviewer', 'Producer');
    await cssClick('[aria-label="Confirm baseline approval"]');
    await click('Approve local baseline');
    await sidebar('Readiness', 'Production Plan');
    await cssClick('.pp-transfer > summary');
    await click('Preview package intake');
    await input('Package reviewer', 'Producer');
    await click('Approve local intake');
    await verify(
      'Validated schedule opens a scoped unsigned package passport',
      bodyHas('Internal package review') + ' && ' + bodyHas('Awaiting authorization'),
    );
    await click('Authorize / Update');
    await input('Review rationale', 'Inspect only the contracted voice package.');
    await cssClick('[aria-label="Confirm scope review"]');
    await click('Request authorization');
    await select('Local reviewer', 'jo');
    await cssClick('[aria-label="Confirm local sign-off"]');
    await click('Record local approval');
    await cssClick('[aria-label="Close Readiness dialog"]');
    await verify(
      'Scoped producer signature authorizes package inspection',
      bodyHas('GO') + ' && !' + bodyHas('Awaiting authorization'),
    );
    await sidebar('Blueprint', 'Production Plan');
    await click('REQ-009');
    await click('Edit specification');
    await input(
      'Record purpose',
      'Deliver a revised narration master with separate narration stems.',
    );
    await click('Save specification');
    await sidebar('Readiness', 'Production Plan');
    await verify(
      'Material Blueprint edit invalidates exactly the linked gate',
      bodyHas('STALE') + ' && ' + bodyHas('Internal package review'),
    );
    await screenshot('stale-package-gate');
  },
);
