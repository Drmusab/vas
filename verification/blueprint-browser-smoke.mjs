import { browserSuite } from './workspace-browser-harness.mjs';
import { fixture as shots } from '../src/lib/shot-list/fixtures.ts';
import { handoff } from '../src/lib/shot-list/production.ts';
await browserSuite(
  {
    name: 'blueprint',
    version: 'v6',
    route: '/pre-production/production-plan/blueprint',
    selector: '.bp[data-hydrated="true"]',
    port: 5203,
    debugPort: 9249,
    height: 900,
  },
  async ({
    navigate,
    evaluate,
    check,
    select,
    input,
    ariaClick,
    cssClick,
    click,
    delay,
    screenshot,
    command,
  }) => {
    const q = JSON.stringify;
    const valid = (name, expr) => check(name, () => evaluate(expr));
    const has = (selector, text) =>
      evaluate('document.querySelector(' + q(selector) + ')?.innerText.includes(' + q(text) + ')');
    const act = async (text, scope = 'dialog') => {
      await evaluate(
        `(()=>{const b=[...document.querySelectorAll(${q(scope + ' button')})].find(e=>e.textContent.trim()===${q(text)});if(!b||b.disabled)throw Error('Missing or disabled '+${q(text)});b.click();})()`,
      );
      await delay(130);
    };
    const close = () => ariaClick('Close blueprint dialog');
    const nav = (text) => act(text, 'nav[aria-label="Blueprint collections"]');
    const id = () => evaluate("document.querySelector('.bp-right .bp-identity strong').innerText");
    const rowCount = () => evaluate("document.querySelectorAll('tr[data-record]').length");
    const btn = async (label) => ariaClick(label);
    await navigate();
    await check(
      'Documentary opens on REQ-002 with twelve canonical requirements',
      async () => (await id()) === 'REQ-002' && (await rowCount()) === 12,
    );
    await screenshot('blueprint-1440');
    await input('Search blueprint', 'on-screen comparison');
    await check('Search finds both duplicate candidates', async () => (await rowCount()) === 2);
    await input('Search blueprint', '');
    await select('Matrix sort', 'Title');
    await btn('Select REQ-014');
    await check(
      'Sorting retains stable requirement identity',
      async () => (await id()) === 'REQ-014',
    );
    await select('Matrix sort', 'Record order');
    await btn('Select REQ-002');
    await btn('Zoom in');
    await valid(
      'Canvas zoom updates its local transform',
      "document.querySelector('.bp-canvas').innerText.includes('125%')",
    );
    await btn('Pan graph Left');
    await valid(
      'Pan changes the graph view only',
      "document.querySelector('.bp-graph svg>g').getAttribute('transform').includes('-32')",
    );
    await click('Fit');
    await evaluate('document.querySelector(\'[aria-label="Inspect WP-004"]\').focus()');
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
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
    await delay(140);
    await check(
      'Keyboard selection of a graph package drives the inspector',
      async () => (await id()) === 'WP-004',
    );
    await btn('Select REQ-002');
    await select('Workspace focus', 'Focus blueprint');
    await valid(
      'Blueprint focus keeps the graph in place and hides the matrix',
      "!document.querySelector('.bp-matrix')&&!!document.querySelector('.bp-canvas')",
    );
    await select('Workspace focus', 'Split');
    await cssClick('[aria-label="Mark REQ-002"]');
    await cssClick('[aria-label="Mark REQ-006"]');
    await click('Bulk actions (2)');
    await input('Decision rationale', 'Review the visual brief together.');
    await cssClick('[aria-label="Confirm impact"]');
    await act('Apply bulk action');
    await valid(
      'Bulk review updates both marked requirements',
      "[...document.querySelectorAll('[data-record=REQ-002],[data-record=REQ-006]')].every(r=>r.innerText.includes('In review'))",
    );
    await btn('Undo blueprint change');
    await btn('Redo blueprint change');
    await valid(
      'Redo restores the atomic bulk review',
      "[...document.querySelectorAll('[data-record=REQ-002],[data-record=REQ-006]')].every(r=>r.innerText.includes('In review'))",
    );
    await btn('Undo blueprint change');
    await click('Compile contract');
    await select('Compile package', 'WP-011');
    await check(
      'Archive contract shows diagnostics and disables compilation',
      async () =>
        (await has('dialog', 'Blocked')) &&
        (await evaluate(
          "[...document.querySelectorAll('dialog button')].find(b=>b.innerText==='Compile locally').disabled",
        )),
    );
    await select('Compile package', 'WP-007');
    await act('Compile locally');
    await check(
      'Approved voiceover package compiles locally',
      async () => await has('dialog', 'Compiled locally'),
    );
    await screenshot('compiled-voiceover');
    await evaluate(
      'window.bpFiles=[];const savedURL=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{window.bpBlob=b;return savedURL(b)};HTMLAnchorElement.prototype.click=async function(){window.bpFiles.push({name:this.download,body:await window.bpBlob.text()})}',
    );
    for (const dest of ['Runway', 'Resources', 'Readiness', 'Studio']) {
      await select('Destination preview', dest);
      await valid(
        dest + ' preview carries its own payload',
        `JSON.parse(document.querySelector('dialog pre').innerText).destination===${q(dest)}`,
      );
    }
    for (const format of ['JSON', 'Markdown', 'CSV']) {
      await select('Manifest format', format);
      await act('Download manifest preview');
      await valid(
        format + ' download matches its preview',
        "window.bpFiles.at(-1).body===document.querySelector('dialog pre').textContent",
      );
    }
    await close();
    await click('Review gaps');
    await check(
      'Gap inspection exposes source and structural rules',
      async () =>
        (await has('dialog', 'criteria.missing')) && (await has('dialog', 'source.Stale')),
    );
    await close();
    await cssClick('.bp-lower details:last-child .bp-entry');
    await input('Proposal rationale', 'Attach the original data release before animation.');
    await act('Accept as draft');
    await close();
    await check(
      'Accepting a local suggestion creates a proposed draft',
      async () => (await rowCount()) === 13 && (await has('.bp-right .bp-identity', 'Draft')),
    );
    await btn('Undo blueprint change');
    await cssClick('.bp-lower details:last-child .bp-entry:last-child');
    await input(
      'Conflict rationale',
      'Documentary evidence and labeled illustrative insert use distinct variants.',
    );
    await act('Intentional variation');
    await check(
      'Conflict resolution is recorded on the compared specifications',
      async () => await has('dialog', 'Intentional variation'),
    );
    await close();
    await click('Import shot references');
    const u = shots(),
      h = handoff(u.plan, u.sources, ['SH-043'], 'Production Plan');
    await evaluate(
      `(()=>{const t=new DataTransfer();t.items.add(new File([${q(JSON.stringify(h))}],'shot-list.json',{type:'application/json'}));const i=document.querySelector('dialog input[type=file]');i.files=t.files;i.dispatchEvent(new Event('change',{bubbles:true}));})()`,
    );
    await delay(230);
    await check('Source import previews an actual Shot List export', () => has('dialog', 'SH-043'));
    await act('Use observed references');
    await cssClick('.bp-head button:nth-of-type(2)');
    await cssClick('dialog details:first-of-type summary');
    await input('External entity ID', 'TF-compare');
    await input('External revision', 'teaching-2');
    await input('External label', 'Worked comparison example');
    await act('Register reference');
    await check('Registering a supplied teaching revision selects the new source', () =>
      has('dialog article', 'TF-compare'),
    );
    await select('Observed source', 'Script|SB-042');
    await cssClick('dialog details:nth-of-type(2) summary');
    await input('Observed revision ID', 'editorial-r4');
    await input(
      'Source change description',
      'The source language now includes an additional qualification.',
    );
    await act('Record observation');
    await input(
      'Reassessment rationale',
      'Rechecked the diagram labels against the revised wording.',
    );
    await act('Reassess REQ-002');
    await valid(
      'Reassessment affects one requirement while other linked records remain stale',
      "![...document.querySelectorAll('dialog button')].some(b=>b.textContent==='Reassess REQ-002')&&[...document.querySelectorAll('dialog button')].some(b=>b.textContent==='Reassess REQ-014')",
    );
    await close();
    await select('Blueprint project', 'empty');
    await check('Empty project shows an actionable matrix state', () =>
      has('.bp-matrix', 'Create first record'),
    );
    await act('Create first record', '.bp-matrix');
    await input('Record title', 'Describe the comparison');
    await input('Record purpose', 'Explain the field observation with two labeled examples.');
    await select('Source origin', 'Storyboard|PN-007');
    await act('Save specification');
    const req = await id();
    await nav('Work packages');
    await btn('Add matrix record');
    await input('Record title', 'Scientific illustration');
    await input('Record purpose', 'Provide the editorial diagram.');
    await input('Package scope', 'One reusable plate and labels.');
    await act('Save specification');
    const wp = await id();
    await nav('Deliverables');
    await btn('Add matrix record');
    await input('Record title', 'Comparison plate');
    await input('Record purpose', 'Illustrate the underlying comparison.');
    await input('Expected format', 'SVG');
    await input('Technical specification', 'Two labeled plots with an editable key.');
    await act('Save specification');
    const del = await id();
    await act('Add criterion', '.bp-right');
    await input('Acceptance condition', 'Check that both axes and the data source are labeled.');
    await act('Save criterion');
    await act('Edit relationships', '.bp-right');
    const attach = async (k, a, b) => {
      await select('Relationship kind', k);
      await select('From record', a);
      await select('To record', b);
      await input('Relationship rationale', 'The plate supplies the specified comparison.');
      await act('Link records');
    };
    await attach('Assignment', req, wp);
    await attach('Ownership', wp, del);
    await attach('Satisfaction', req, del);
    await attach('Satisfaction', req, del);
    await check('Duplicate link is rejected with an actionable error', () =>
      has('dialog [role=alert]', 'already exists'),
    );
    await close();
    for (const [view, key] of [
      ['Requirements', req],
      ['Work packages', wp],
      ['Deliverables', del],
    ]) {
      await nav(view);
      await btn('Select ' + key);
      for (const transition of ['In review', 'Approved']) {
        await btn('Actions for ' + key);
        await select('Review decision', transition);
        await input('Decision rationale', 'Checked the specification and source references.');
        await act('Update review');
      }
    }
    await click('Compile contract');
    await select('Compile package', wp);
    await act('Compile locally');
    await select('Destination preview', 'Studio');
    await check(
      'End-to-end package includes the approved requirements, observed panel and untested output criterion',
      async () => {
        const m = await evaluate("JSON.parse(document.querySelector('dialog pre').innerText)");
        return (
          m.state === 'Compiled locally' &&
          m.requirements[0].id === req &&
          m.workPackage.id === wp &&
          m.deliverables[0].id === del &&
          m.criteria[0].status === 'Not tested' &&
          m.origins[0].source === 'Storyboard|PN-007' &&
          m.preview.outputs[0].format === 'SVG'
        );
      },
    );
    await close();
    await cssClick('.bp-head button');
    await input('Snapshot name', 'Field review');
    await act('Capture snapshot');
    await check('Named snapshots retain a full specification revision', () =>
      has('dialog', 'Field review'),
    );
    await close();
    await select('Blueprint project', 'documentary');
    await command('Emulation.setDeviceMetricsOverride', {
      width: 960,
      height: 640,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(180);
    await valid(
      '960px layout contains table overflow and collapses secondary panels',
      "document.documentElement.scrollWidth<=innerWidth&&getComputedStyle(document.querySelector('.bp-right')).display==='none'&&[...document.querySelectorAll('.bp-lower details')].every(d=>!d.open)",
    );
    await screenshot('matrix-960');
    await evaluate(
      "[...document.querySelectorAll('.bp-strip button')].find(b=>b.textContent.trim()==='Inspector').focus()",
    );
    const key = async (key, n) => {
      await command('Input.dispatchKeyEvent', {
        type: 'keyDown',
        key,
        code: key,
        windowsVirtualKeyCode: n,
        ...(key === 'Enter' ? { text: '\r' } : {}),
      });
      await command('Input.dispatchKeyEvent', {
        type: 'keyUp',
        key,
        code: key,
        windowsVirtualKeyCode: n,
      });
      await delay(130);
    };
    await key('Enter', 13);
    await valid(
      'Keyboard opens a modal compact inspector',
      "!!document.querySelector('dialog.drawer:modal')&&document.querySelector('dialog').contains(document.activeElement)",
    );
    await screenshot('inspector-960');
    await key('Escape', 27);
    await valid(
      'Escape returns focus to the inspector opener',
      "!document.querySelector('dialog')&&document.activeElement.textContent.trim()==='Inspector'",
    );
  },
);
