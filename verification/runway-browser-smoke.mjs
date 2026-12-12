import { browserSuite } from './workspace-browser-harness.mjs';
import { fixture } from '../src/lib/blueprint/fixtures.ts';
import { compile, serialize } from '../src/lib/blueprint/compiler.ts';
await browserSuite(
  {
    name: 'runway',
    version: 'v6',
    route: '/pre-production/production-plan/runway',
    selector: '.rw[data-ready="true"]',
    port: 5204,
    debugPort: 9250,
    height: 900,
  },
  async ({
    navigate,
    command,
    evaluate,
    check,
    click,
    cssClick,
    ariaClick,
    input,
    select,
    screenshot,
    delay,
  }) => {
    const q = JSON.stringify,
      has = (s, t) =>
        evaluate('document.querySelector(' + q(s) + ')?.innerText.includes(' + q(t) + ')'),
      valid = (label, expr) => check(label, () => evaluate(expr)),
      close = () => ariaClick('Close Runway dialog');
    const key = async (k, shift = false) => {
      await command('Input.dispatchKeyEvent', {
        type: 'keyDown',
        key: k,
        code: k,
        ...(k === 'Enter' ? { text: '\r' } : {}),
        modifiers: shift ? 8 : 0,
        windowsVirtualKeyCode: { Enter: 13, ArrowRight: 39, Escape: 27 }[k],
      });
      await command('Input.dispatchKeyEvent', {
        type: 'keyUp',
        key: k,
        code: k,
        modifiers: shift ? 8 : 0,
      });
      await delay(150);
    };
    const apply = async () => {
      await cssClick('[aria-label="Confirm schedule impact"]');
      await click('Apply to draft');
    };
    await navigate();
    await valid(
      'Eight shared items render with the graphics build selected',
      "document.querySelectorAll('.rw-bar').length===8&&document.querySelector('.rw-right .rw-selected').innerText.includes('Motion Graphics Build')",
    );
    await check(
      'Computed baseline and observed forecast are both visible',
      async () => (await has('.rw-metrics', '112 h')) && (await has('.rw-metrics', '128 h')),
    );
    await valid(
      'Short task labels have distinct space on the fitted chart',
      `(() => {
        const labels = [...document.querySelectorAll('.rw-bar > text')].map(el => el.getBoundingClientRect());
        return labels.length > 1 && labels.every((a, i) => labels.slice(i+1).every(b =>
          a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top));
      })()`,
    );
    await screenshot('runway-1440');
    await select('Filter work package', 'WP-006');
    await valid(
      'Package scoping filters Gantt bars',
      "document.querySelectorAll('.rw-bar').length===1",
    );
    await select('Filter work package', 'All packages');
    await input('Search schedule', 'archive assets');
    await valid(
      'Search shares the navigator and Gantt selection model',
      "document.querySelectorAll('.rw-bar').length===1",
    );
    await input('Search schedule', '');
    await ariaClick('Zoom in');
    await check('Zoom changes the displayed time scale', () => has('.rw-gantt footer', '125%'));
    await click('Fit');
    await click('Dependency X-Ray');
    await valid('X-Ray dims unrelated tasks', "!!document.querySelector('.rw-scroll .dim')");
    await click('Dependency X-Ray');
    await evaluate('document.querySelector(\'[aria-label="Schedule Narration Sync"]\').focus()');
    await key('Enter');
    await check('Keyboard task selection updates the inspector', () =>
      has('.rw-right .rw-selected', 'Narration Sync'),
    );
    await key('ArrowRight', true);
    await check('Keyboard resize enters impact review', () => has('dialog', 'Resize duration'));
    await apply();
    await check('Confirmed edit changes the scenario duration', () => has('.rw-right', '17 h'));
    await ariaClick('Undo schedule edit');
    await check('Undo restores the prior duration', () => has('.rw-right', '16 h / 16 h'));
    await ariaClick('Redo schedule edit');
    await check('Redo restores the reviewed edit', () => has('.rw-right', '17 h'));
    await ariaClick('Undo schedule edit');
    const drag = async (handle) => {
      const pos = await evaluate(
        `(()=>{const bar=document.querySelector('[aria-label="Schedule Motion Graphics Build"]');bar.scrollIntoView({block:'center',inline:'center'});const rec=bar.querySelector(${q('PLACEHOLDER')}).getBoundingClientRect();return {x:rec.x+rec.width/2,y:rec.y+rec.height/2};})()`.replace(
          '"PLACEHOLDER"',
          q(handle ? '.rw-handle' : 'rect'),
        ),
      );
      await command('Input.dispatchMouseEvent', { type: 'mouseMoved', ...pos });
      await command('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        button: 'left',
        buttons: 1,
        clickCount: 1,
        ...pos,
      });
      await command('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        buttons: 1,
        x: pos.x + 90,
        y: pos.y,
      });
      await command('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        button: 'left',
        buttons: 0,
        clickCount: 1,
        x: pos.x + 90,
        y: pos.y,
      });
      await delay(200);
    };
    await drag(false);
    await check('Dragging creates a movement proposal with downstream impact', () =>
      has('dialog', 'Move work item'),
    );
    await close();
    await drag(true);
    await check('The resize handle previews a duration change', () =>
      has('dialog', 'Resize duration'),
    );
    await close();
    await click('Sandbox');
    await select('Scenario to inspect', 'Fast Delivery');
    await check('Fast Delivery preview reveals a capacity finding', () =>
      has('dialog', 'Resolve capacity'),
    );
    await click('Open this scenario');
    await click('Capacity & conflicts');
    await check('Capacity inspector reports simultaneous demand', () =>
      has('.rw-dock', 'Over capacity'),
    );
    await evaluate(
      "document.querySelector('.rw-dock').scrollIntoView({block:'end',behavior:'instant'})",
    );
    await screenshot('capacity-fast');
    await evaluate(
      "document.querySelector('.rw-head').scrollIntoView({block:'start',behavior:'instant'})",
    );
    await select('Active scenario', 'Balanced');
    await click('Edit dependencies');
    await select('Dependency type', 'SS');
    await click('Preview dependency');
    await check('Relationship edit opens calculated impact', () =>
      has('dialog', 'Change dependency'),
    );
    await close();
    await click('Suggest adjustments');
    await input('Recovery rationale', 'Reserve a handoff preparation window.');
    await click('Record recovery decision');
    await check('A human decision creates a receipt', () =>
      has('.rw-dock', 'Reserve a handoff preparation window.'),
    );
    await ariaClick('Undo schedule edit');
    await ariaClick('Revision history');
    await check('Immutable fixture baseline is inspectable', () =>
      has('dialog', 'Fixture producer'),
    );
    await close();
    await click('Export');
    await select('Handoff destination', 'Calendar');
    await valid(
      'Calendar handoff carries approved dates and scoped revisions',
      "JSON.parse(document.querySelector('dialog pre').textContent).events.length===8",
    );
    await evaluate(
      'window.rwExport=null;const native=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{window.rwExport=b;return native(b)};HTMLAnchorElement.prototype.click=function(){window.rwName=this.download}',
    );
    await click('Download approved preview');
    await valid(
      'Downloaded payload matches the preview',
      "window.rwExport.text().then(body=>body===document.querySelector('dialog pre').textContent&&window.rwName.endsWith('.json'))",
    );
    await close();
    await select('Schedule dataset', 'Cycle');
    await check('Invalid cycle opens a repairable diagnostic state', () =>
      has('.rw-gantt', 'cycle'),
    );
    await select('Schedule dataset', 'Empty');
    await check('Empty registry offers contract intake', () => has('.rw-gantt', 'Import contract'));
    await click('Import contract');
    const raw = serialize(compile(fixture(), 'WP-007', true), 'Runway', 'JSON');
    await evaluate(
      `(()=>{const t=new DataTransfer();t.items.add(new File([${q(raw)}],'voice.json',{type:'application/json'}));const el=document.querySelector('dialog input[type=file]');el.files=t.files;el.dispatchEvent(new Event('change',{bubbles:true}));})()`,
    );
    await delay(170);
    await click('Open imported schedule');
    await check('Actual Blueprint export supplies a voiceover requirement', () =>
      has('.rw-right', 'REQ-009'),
    );
    await click('Review approval');
    await check('Imported work is blocked pending capacity data', () =>
      has('dialog', 'Resolve capacity'),
    );
    await close();
    await click('Capacity & conflicts');
    await click('Inspect or import snapshot');
    const project = JSON.parse(raw).scope.project;
    await input(
      'Resource snapshot JSON',
      JSON.stringify({
        project,
        revision: 'resource-review-1',
        stale: false,
        rows: [
          {
            id: 'Editorial',
            title: 'Editor',
            capacity: 1,
            calendar: 'Office',
            capabilities: ['Editorial'],
            bookings: [],
          },
        ],
      }),
    );
    await click('Use supplied capacity');
    await check('An unscoped capacity snapshot requires explicit workspace verification', () =>
      evaluate("document.body.innerText.includes('Verify the origin of an unversioned snapshot')"),
    );
    await cssClick('dialog input[type="checkbox"]');
    await click('Use supplied capacity');
    await click('Inspect or import snapshot');
    await click('Review capacity change');
    await apply();
    await click('Review approval');
    await input('Schedule reviewer', 'Test producer');
    await cssClick('[aria-label="Confirm baseline approval"]');
    await click('Approve local baseline');
    await click('Export');
    await select('Handoff destination', 'Studio');
    await valid(
      'Imported package reaches an approved, source-linked Studio preview',
      "JSON.parse(document.querySelector('dialog pre').innerText).deliverables.some(r=>r.id==='DEL-010')",
    );
    await close();
    await select('Schedule dataset', 'Documentary');
    await click('Execution overview');
    await command('Emulation.setDeviceMetricsOverride', {
      width: 960,
      height: 640,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await evaluate('window.scrollTo(0,0)');
    await delay(160);
    await valid(
      'Compact Gantt contains timeline overflow',
      "document.documentElement.scrollWidth<=innerWidth&&getComputedStyle(document.querySelector('.rw-right')).display==='none'",
    );
    await screenshot('runway-960');
    await evaluate(
      "[...document.querySelectorAll('.rw-sub button')].find(b=>b.textContent.trim()==='Inspector').focus()",
    );
    await key('Enter');
    await valid(
      'Compact inspector traps keyboard focus',
      "!!document.querySelector('dialog:modal')&&document.querySelector('dialog').contains(document.activeElement)",
    );
    await screenshot('inspector-960');
    await key('Escape');
    await valid(
      'Escape restores focus to the inspector opener',
      "!document.querySelector('dialog')&&document.activeElement.textContent.trim()==='Inspector'",
    );
  },
);
