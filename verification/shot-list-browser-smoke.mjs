import { fixture as storyboard } from '../src/lib/storyboard/fixtures.ts';
import { handoff as exportFrames } from '../src/lib/storyboard/planning.ts';
import { sampleSpec } from '../src/lib/shot-list/fixtures.ts';
import { browserSuite } from './workspace-browser-harness.mjs';
await browserSuite(
  {
    name: 'shot-list',
    version: 'v5',
    route: '/pre-production/shot-list',
    selector: '.sl[data-hydrated="true"]',
    port: 5202,
    debugPort: 9248,
    height: 900,
  },
  async ({
    navigate,
    check,
    evaluate,
    ariaClick,
    click,
    input,
    select,
    cssClick,
    delay,
    screenshot,
    command,
  }) => {
    const valid = (label, js) => check(label, () => evaluate(js));
    await navigate();
    await valid(
      'Documentary opens on SH-043 with twelve demonstration shots',
      "document.querySelectorAll('[data-shot]').length===12 && document.querySelector('.sl-ident').innerText.includes('SH-043')",
    );
    await screenshot('documentary-1440');
    await input('Search shots', 'worksheet calculation');
    await valid(
      'Search narrows rows to the matching description',
      "document.querySelectorAll('[data-shot]').length===1",
    );
    await input('Search shots', '');
    await cssClick('th button[title="Sort by Duration"]');
    await valid(
      'Presentation sorting moves short shots ahead of the 18-second graphic',
      "document.querySelectorAll('[data-shot]')[2].dataset.shot !== 'SH-043'",
    );
    await cssClick('th button[title="Sort by Order"]');
    await valid(
      'Returning to story order restores position three',
      "document.querySelectorAll('[data-shot]')[2].dataset.shot === 'SH-043'",
    );
    await select('Method filter', 'Archive / stock');
    await select('Status filter', 'Blocked');
    await valid(
      'Method and readiness filters identify the uncleared archive shot',
      "document.querySelectorAll('[data-shot]').length===1&&document.querySelector('[data-shot]').dataset.shot==='SH-045'",
    );
    await select('Method filter', 'All');
    await select('Status filter', 'All');
    await evaluate("document.querySelector('[data-shot=SH-043] button[title*=duration]').focus()");
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'F2',
      code: 'F2',
      windowsVirtualKeyCode: 113,
    });
    await command('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'F2',
      code: 'F2',
      windowsVirtualKeyCode: 113,
    });
    await delay(100);
    await valid(
      'F2 focuses the in-cell duration editor',
      "document.activeElement.getAttribute('aria-label')==='Inline Duration'",
    );
    await input('Inline Duration', '20');
    await cssClick('[aria-label="Save Duration"]');
    await valid(
      'Inline timing edit updates the scene total',
      "document.querySelector('.sl-table-foot').innerText.includes('2:32')",
    );
    await ariaClick('Undo shot change');
    await ariaClick('Edit selected shot');
    await input('Shot description', 'Revised correlation explainer');
    await click('Save specification');
    await valid(
      'Editor updates the correct frame-linked shot',
      "document.querySelector('[data-shot=SH-043]').innerText.includes('Revised correlation explainer')",
    );
    await ariaClick('Undo shot change');
    await valid(
      'Undo restores the previous text',
      "document.querySelector('[data-shot=SH-043]').innerText.includes('Correlation vs Causation Explainer')",
    );
    await ariaClick('Move earlier');
    await valid(
      'Explicit reorder changes story position',
      "document.querySelectorAll('[data-shot]')[1].dataset.shot==='SH-043'",
    );
    await ariaClick('Undo shot change');
    await ariaClick('Duplicate selected shot');
    await valid(
      'Duplication assigns a new identity',
      "document.querySelectorAll('[data-shot]').length===13&&new Set([...document.querySelectorAll('[data-shot]')].map(r=>r.dataset.shot)).size===13",
    );
    await ariaClick('Remove selected shot');
    await click('Confirm removal');
    await valid(
      'Removing the copy preserves the original',
      "document.querySelectorAll('[data-shot]').length===12 && !!document.querySelector('[data-shot=SH-043]')",
    );
    const close = () => ariaClick('Close shot dialog');
    const rows = () =>
      evaluate("[...document.querySelectorAll('[data-shot]')].map(r=>r.dataset.shot).join(',')");
    const openHistory = () => cssClick('.sl-head button');
    await ariaClick('Select SH-043');
    await ariaClick('Remove selected shot');
    await click('Confirm removal');
    await valid(
      'Protected removal requires human confirmation and shows projected coverage',
      "document.querySelector('dialog [role=alert]').innerText.includes('confirm')&&document.querySelector('dialog').innerText.includes('if shot is lost')",
    );
    await close();
    await click('Review shot');
    await select('Review decision', 'Approved');
    await input('Review rationale', 'Inspected both source panels and checked the qualification.');
    await click('Record review');
    await valid(
      'Editorial approval makes the complete specification ready while execution remains in progress',
      "document.querySelector('dialog').innerText.includes('Readiness Ready · Execution In progress')",
    );
    await close();
    await openHistory();
    await valid(
      'Approval captures an immutable named snapshot',
      "document.querySelector('dialog').innerText.includes('Approved SH-043')",
    );
    await close();
    await cssClick('.sl-ripple');
    await select('Source change', 'Visual intent changed');
    await input('Changed input', 'Hold both labeled examples until the qualification is spoken.');
    await click('Simulate upstream revision');
    await valid(
      'Ripple flags dependent shots and skips an unrelated shot',
      "document.querySelector('dialog').innerText.includes('Acknowledge SH-043')&&!document.querySelector('dialog').innerText.includes('Acknowledge SH-042')",
    );
    await input('Ripple rationale', 'Both callouts still preserve the qualifying wording.');
    await click('Acknowledge SH-043');
    await valid(
      'Acknowledging one specification leaves other affected shots pending',
      "!document.querySelector('dialog').innerText.includes('Acknowledge SH-043')&&document.querySelector('dialog').innerText.includes('Acknowledge SH-041')",
    );
    await close();
    await cssClick('.sl-routes button:nth-child(2)');
    await input('Route rationale', 'Use the simpler illustration with source labels.');
    await click('Prefer alternative');
    await click('Adopt route');
    await valid(
      'Alternative adoption preserves identity and reopens technical requirements',
      "document.querySelector('[data-shot=SH-043]').innerText.includes('Diagram')&&document.querySelector('.sl-inspector').innerText.includes('Unknown')",
    );
    await ariaClick('Undo shot change');
    await valid(
      'Undo restores the motion design route',
      "document.querySelector('[data-shot=SH-043]').innerText.includes('Motion graphics')",
    );
    const beforeOrder = await rows();
    await click('Review execution order →');
    await click('Preview execution order');
    await click('Adopt execution order');
    await check(
      'Adopting a setup proposal preserves editorial order',
      async () => beforeOrder === (await rows()),
    );
    await ariaClick('Undo shot change');
    await click('Validate coverage');
    await select('Coverage item', 'S04-C0');
    await select('Requirement state', 'Intentionally omitted');
    await click('Save coverage contract');
    await valid(
      'Omission requires a coverage rationale',
      "document.querySelector('dialog [role=alert]').innerText.includes('Explain the omission')",
    );
    await input(
      'Coverage rationale',
      'Alternate establishing coverage agreed for this working plan.',
    );
    await click('Save coverage contract');
    await click('Validate coverage');
    await select('Coverage item', 'S04-C0');
    await valid(
      'A deliberate omission is retained with its reason',
      "document.querySelector('[aria-label=\"Requirement state\"]').value==='Intentionally omitted'&&document.querySelector('[aria-label=\"Coverage rationale\"]').value.includes('Alternate')",
    );
    await close();
    await ariaClick('Undo shot change');
    for (const id of ['SH-042', 'SH-044']) await cssClick('[aria-label="Mark ' + id + '"]');
    await click('Bulk edit 2');
    await select('Bulk field', 'Add tag');
    await input('Bulk value', 'pickup-pass');
    await cssClick('[aria-label="Confirm impact"]');
    await click('Apply bulk edit');
    await input('Search shots', 'pickup-pass');
    await check(
      'Confirmed bulk edit changes exactly the marked records',
      async () => (await rows()) === 'SH-042,SH-044',
    );
    await input('Search shots', '');
    await click('Export handoff');
    await select('Handoff destination', 'Studio');
    await click('Build handoff preview');
    await valid(
      'Studio preview contains both selected records, source revisions and blockers',
      "(()=>{const p=JSON.parse(document.querySelector('dialog pre').innerText);return p.destination==='Studio'&&p.rows.length===2&&p.rows.every(r=>r.sourceReferences.length&&r.shotRevision&&r.route)&&p.rows.some(r=>r.findings.length)})()",
    );
    await evaluate(
      'window.slDownloads=[];const slBlob=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{window.slBlob=b;return slBlob(b)};HTMLAnchorElement.prototype.click=async function(){window.slDownloads.push({name:this.download,body:await window.slBlob.text()})}',
    );
    for (const format of ['JSON', 'CSV', 'Markdown']) {
      await select('Export format', format);
      await click('Download preview');
      await valid(
        format + ' download contains the displayed preview',
        "window.slDownloads.at(-1).body===document.querySelector('dialog pre').textContent&&window.slDownloads.at(-1).name.includes('studio')",
      );
    }
    await close();
    await cssClick('.sl-assist button');
    await click('Preview planning suggestion');
    await valid(
      'Planning assistance identifies the target revision and the simulated source',
      "document.querySelector('dialog').innerText.includes('simulated sample')&&document.querySelector('dialog').innerText.includes('SH-043')",
    );
    await click('Apply planning note');
    await openHistory();
    await input('Snapshot name', 'Field review');
    await click('Capture snapshot');
    await close();
    await ariaClick('Edit selected shot');
    await input('Shot description', 'Temporary revision');
    await click('Save specification');
    await openHistory();
    await click('Restore as new draft');
    await valid(
      'Restoring a named snapshot retains the preceding working revision for inspection',
      "!document.querySelector('[data-shot=SH-043]').innerText.includes('Temporary revision')",
    );
    await openHistory();
    await valid(
      'History retains the outgoing draft',
      "document.querySelector('dialog').innerText.includes('Before restoring Field review')",
    );
    await close();
    await click('Generate shots');
    await select('Suggested method', 'Diagram');
    await click('Adopt draft shot');
    await valid(
      'Storyboard intent creates a linked draft with unresolved production inputs',
      "document.querySelectorAll('[data-shot]').length===13&&document.querySelector('.sl-inspector').innerText.includes('Unknown')",
    );
    await ariaClick('Undo shot change');
    await ariaClick('Select SH-043');
    await command('Emulation.setDeviceMetricsOverride', {
      width: 960,
      height: 640,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(220);
    await valid(
      'Compact layout keeps overflow within the table',
      "document.documentElement.scrollWidth<=innerWidth&&getComputedStyle(document.querySelector('.sl-nav')).display==='none'&&document.querySelector('.sl-table-scroll').scrollWidth>=document.querySelector('.sl-table-scroll').clientWidth",
    );
    await screenshot('table-960');
    await evaluate(
      "[...document.querySelectorAll('.sl-context button')].find(b=>b.innerText==='Inspector').focus()",
    );
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
      text: '\r',
    });
    await command('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
    });
    await delay(150);
    await valid(
      'Keyboard opens the selected shot in a modal inspector',
      "!!document.querySelector('dialog.drawer:modal')&&document.querySelector('dialog').contains(document.activeElement)",
    );
    await screenshot('inspector-960');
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
    await delay(150);
    await valid(
      'Escape restores focus to the inspector opener',
      "!document.querySelector('dialog')&&document.activeElement.innerText==='Inspector'",
    );
    await select('Shot plan project', 'empty');
    await click('Create first shot');
    await input('New shot description', 'Interview pickup');
    await click('Create shot');
    await input('Visual intent', 'Introduce the field observer.');
    await click('Save specification');
    await valid(
      'Blank project supports creation and selection',
      "document.querySelectorAll('[data-shot]').length===1 && document.querySelector('.sl-ident').innerText.includes('Interview pickup')",
    );
    await select('Shot plan project', 'valley');
    await command('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(150);
    const upstream = storyboard('valley');
    const pack = exportFrames(upstream.board, ['PN-008'], 'Shot List', upstream.sources);
    await click('Generate shots');
    await evaluate(
      `(()=>{const transfer=new DataTransfer();transfer.items.add(new File([${JSON.stringify(JSON.stringify(pack))}],'storyboard-handoff.json',{type:'application/json'}));const input=document.querySelector('[aria-label="Import Storyboard handoff"]');input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}))})()`,
    );
    await delay(220);
    await valid(
      'File input accepts a revision-specific export from Storyboard',
      "document.querySelector('dialog').innerText.includes('storyboard-handoff.json')&&document.querySelector('dialog').innerText.includes('PN-008')",
    );
    await select('Suggested method', 'Diagram');
    await click('Adopt draft shot');
    const importedId = await evaluate("document.querySelector('.sl-ident strong').innerText");
    await ariaClick('Edit selected shot');
    const diagram = sampleSpec('Diagram');
    for (const [field, value] of Object.entries(diagram.values)) await input(field, value);
    await input('Setup', 'Diagram bench');
    for (const kind of ['Asset', 'Resource', 'Rights', 'Feasibility'])
      await select(kind + ' readiness', 'Available');
    await select('Link coverage requirement', 'S04-C2');
    await click('Save specification');
    await click('Review shot');
    await select('Review decision', 'Approved');
    await input(
      'Review rationale',
      'Checked the frame revision, diagram labels, linked source and production inputs in this fixture.',
    );
    await click('Record review');
    await valid(
      'Imported diagram reaches Ready after technical input and human approval',
      "document.querySelector('dialog').innerText.includes('Specification Approved · Readiness Ready')",
    );
    await close();
    await click('Validate coverage');
    await select('Coverage item', 'S04-C2');
    await valid(
      'Approved imported diagram fulfills the evidence close-up requirement',
      "document.querySelector('[aria-label=\"Coverage item\"]').selectedOptions[0].text.includes('Covered')",
    );
    await close();
    await ariaClick('Preview handoff for ' + importedId);
    await click('Build handoff preview');
    await check(
      'Production handoff retains the imported frame revision, execution route, coverage, decision and manifest ID',
      async () => {
        const preview = await evaluate(
          "JSON.parse(document.querySelector('dialog pre').innerText)",
        );
        const shot = preview.rows[0];
        return (
          preview.rows.length === 1 &&
          shot.shotId === importedId &&
          shot.route.kind === 'diagram-data-brief' &&
          shot.coverage.includes('S04-C2') &&
          shot.readiness === 'Ready' &&
          shot.storyboardHandoff.handoffId === pack.id &&
          shot.sourceReferences.some(
            (a) => a.id === 'PN-008' && a.version === pack.rows[0].panelRevision,
          ) &&
          shot.receipts.some((r) => r.after === 'Approved')
        );
      },
    );
    await close();
  },
);
