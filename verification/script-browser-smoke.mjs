import { browserSuite } from './workspace-browser-harness.mjs';

await browserSuite(
  {
    name: 'script',
    version: 'v5',
    route: '/pre-production/script',
    selector: '.sc-workspace[data-hydrated="true"]',
    port: 5200,
    debugPort: 9246,
    height: 900,
  },
  async ({
    navigate,
    command,
    evaluate,
    check,
    cssClick,
    ariaClick,
    select,
    input,
    delay,
    screenshot,
  }) => {
    const q = JSON.stringify;
    const dialog = '.sc-dialog';
    const inspector = '.sc-inspector';
    const coreText = '#script-row-SB-042 .sc-text';
    const read = (selector) =>
      evaluate('document.querySelector(' + q(selector) + ')?.textContent.trim()');
    const shows = (selector, text) =>
      evaluate('document.querySelector(' + q(selector) + ')?.innerText.includes(' + q(text) + ')');
    const verify = (name, expression) => check(name, () => evaluate(expression));
    const close = () => ariaClick('Close script dialog');
    async function press(text, scope = '.sc-workspace') {
      await evaluate(
        `(()=>{const button=[...document.querySelectorAll(${q(scope + ' button')})].find(b=>b.getClientRects().length && b.textContent.replace(/\\s+/g, ' ').trim()===${q(text)});if(!button || button.disabled) throw Error('Unavailable action: '+${q(text)});button.click()})()`,
      );
      await delay(100);
    }
    async function exportData() {
      await press('Export');
      await select('Export format', 'JSON');
      return JSON.parse(await read('dialog pre'));
    }
    const key = async (key, code, keyCode) => {
      const data = { key, code, windowsVirtualKeyCode: keyCode };
      await command('Input.dispatchKeyEvent', {
        type: 'keyDown',
        ...data,
        ...(key === 'Enter' ? { text: '\r' } : {}),
      });
      await command('Input.dispatchKeyEvent', { type: 'keyUp', ...data });
      await delay(100);
    };
    await navigate();
    await check(
      'Story shell opens the documentary with a source-linked passage selected',
      async () =>
        (await shows('.sc-heading', 'Script')) &&
        (await shows(inspector, 'CL-014')) &&
        (await shows('.sc-contextbar', 'Restoring the Valley')),
    );
    await verify(
      'Desktop has navigator, canvas and inspector columns',
      "getComputedStyle(document.querySelector('.sc-grid')).gridTemplateColumns.split(' ').length === 3",
    );
    await screenshot('documentary-1440');
    const original = await read(coreText);
    await ariaClick('Edit text of SB-042');
    await input('Edit SB-042', 'Field note. ' + original);
    await check(
      'Live editing preserves the selected passage and word count updates',
      async () =>
        (await shows('.sc-edit-foot', 'words')) && (await shows(inspector, 'claim · valid')),
    );
    await press('Done');
    await ariaClick('Undo script edit');
    await check('Undo restores exact wording', async () => (await read(coreText)) === original);
    await ariaClick('Redo script edit');
    await check('Redo restores edited words', async () =>
      (await read(coreText)).startsWith('Field note.'),
    );
    await ariaClick('Undo script edit');
    await cssClick('input[aria-label="Source links"]');
    await verify(
      'Source lens removes inline links and highlights',
      "!document.querySelector('#script-row-SB-042 header .sc-chip, #script-row-SB-042 .sc-text mark')",
    );
    await cssClick('input[aria-label="Source links"]');
    await input('Search script', 'CL-014');
    await verify(
      'Search finds actual linked references',
      "document.querySelectorAll('.sc-page').length===1",
    );
    await press('On-screen Text', '.sc-filters');
    await verify(
      'Block type and search combine',
      "document.querySelectorAll('.sc-page').length===0",
    );
    await press('All', '.sc-filters');
    await input('Search script', '');
    await press('Inspect source', inspector);
    await cssClick('dialog .sc-record');
    await check(
      'Source preview exposes the local owner and its revision',
      async () =>
        (await shows(dialog, 'Research Lab')) &&
        (await shows(dialog, 'CL-014')) &&
        (await shows(dialog, 'r3')),
    );
    await close();
    await press('Propose rewrite', inspector);
    await input(
      'Proposed wording',
      'The experiment proves the intervention caused the measured change.',
    );
    await press('Accept patch', dialog);
    await check(
      'Escalated certainty requires an explicit review rationale',
      async () =>
        (await shows('dialog [role="alert"]', 'meaning warnings')) &&
        (await read(coreText)) === original,
    );
    await input(
      'Rewrite rationale',
      'Review the proposed change in certainty against the original field log.',
    );
    await press('Keep for review', dialog);
    await check(
      'Keeping a proposal preserves the passage',
      async () => (await read(coreText)) === original,
    );
    await press('Propose rewrite', inspector);
    const qualified =
      'Researchers found an association between the intervention and the observed change. The observation does not establish causation.';
    await input('Proposed wording', qualified);
    await input(
      'Rewrite rationale',
      'Preserved uncertainty and the original source qualification.',
    );
    await press('Accept patch', dialog);
    await check(
      'Accept applies the reviewed wording and flags the displaced anchor',
      async () =>
        (await read(coreText)) === qualified &&
        (await shows(inspector, 'claim · unresolved')) &&
        (await shows(inspector, 'CL-014')),
    );
    await press('claim · unresolved', inspector);
    const start = qualified.indexOf('association');
    await input('Anchor start', String(start));
    await input('Anchor end', String(start + 'association'.length));
    await press('Attach to selected span', dialog);
    await check(
      'Manual reattachment highlights the exact replacement span',
      async () => (await read(coreText + ' mark')) === 'association',
    );
    await press('Preview handoff', inspector);
    await press('Build handoff preview', dialog);
    await check(
      'Unapproved anchor and cue appear in a revision-specific handoff',
      async () =>
        (await shows('dialog .sc-meaning', 'Needs review')) &&
        (await shows('dialog .sc-meaning', 'CUE-01')) &&
        (await shows('dialog .sc-meaning', 'Anchor requires review')),
    );
    await close();
    await ariaClick('Select SB-045');
    await press('Propose rewrite', inspector);
    await verify(
      'Obsolete rewrite cannot be accepted',
      "document.querySelector('dialog').innerText.includes('Stale proposal') && [...document.querySelectorAll('dialog button')].find(b=>b.textContent.trim()==='Accept patch').disabled",
    );
    await close();
    await press('Preview handoff', inspector);
    await cssClick('dialog input[value="SB-042"]');
    await cssClick('dialog input[value="SB-045"]');
    await select('Handoff destination', 'Studio');
    await press('Build handoff preview', dialog);
    await check(
      'Approved quote can enter a scoped Studio handoff preview',
      async () =>
        (await shows('dialog .sc-meaning', 'Ready for production review')) &&
        (await shows('dialog .sc-meaning', 'SB-045')),
    );
    await close();
    await ariaClick('Select SB-040');
    await press('Review block', inspector);
    await select('Editorial decision', 'Approved');
    await input('Review rationale', 'Reviewed the opening line against the script objective.');
    await press('Record decision', dialog);
    await check(
      'Block approval updates the inspector',
      async () => await shows(inspector, 'Approved'),
    );
    await press('Add cue', '.sc-lower');
    await input('Cue description', 'Open on a wide valley shot.');
    await select('Cue destination', 'Shot List');
    await press('Save cue', dialog);
    await check(
      'New cue is displayed on its block',
      async () => await shows('.sc-lower', 'Open on a wide valley shot.'),
    );
    await press('Adjust delivery', '.sc-lower');
    await input('Target WPM', '160');
    await input('Planned pause', '3');
    await press('Save delivery settings', dialog);
    await check(
      'Narration panel reflects the new delivery target',
      async () => await shows('.sc-lower', '160 wpm'),
    );
    await press('Draft', '.sc-toolbar');
    await input('Revision name', 'Valley production draft');
    await input('Revision notes', 'Checkpoint the reviewed wording.');
    await press('Create working draft', dialog);
    await check(
      'New working draft appears in the canvas',
      async () => await shows('.sc-canvas-bar', 'Valley production draft'),
    );
    await cssClick('.sc-revision');
    await press('Restore as new draft', dialog);
    await input('Revision name', 'Restored valley');
    await press('Create working draft', dialog);
    const data = await exportData();
    await check(
      'Restore preserves the outgoing draft and creates distinct ancestry',
      async () =>
        data.draft.number === 5 &&
        data.snapshots.some((s) => s.draft.label === 'Valley production draft') &&
        data.snapshots.some((s) => s.id === data.draft.parent),
    );
    await check(
      'JSON export retains captured handoffs and human review decisions',
      async () =>
        data.handoffs.length === 2 &&
        data.snapshots.some((s) =>
          s.draft.events.some((e) => e.rationale.includes('opening line')),
        ),
    );
    await select('Export format', 'Plain text');
    const plain = await read('dialog pre');
    await evaluate(
      'window.__scriptDownload=null;const capture=URL.createObjectURL.bind(URL);URL.createObjectURL=blob=>{window.__scriptDownload=blob.text();return capture(blob)};HTMLAnchorElement.prototype.click=function(){window.__scriptExtension=this.download}',
    );
    await press('Download script', dialog);
    await check(
      'Local download uses the active plain-text content and filename',
      async () =>
        (await evaluate('window.__scriptDownload')) === plain &&
        (await evaluate('window.__scriptExtension')).endsWith('.txt'),
    );
    await close();
    await select('Script project', 'blank');
    await check(
      'Empty project offers a first section',
      async () =>
        (await read('.sc-pages')).length > 0 &&
        (await evaluate("document.querySelectorAll('.sc-page').length===0")),
    );
    await ariaClick('Add section');
    await input('Section title', 'Field notes');
    await press('Create section', dialog);
    await press('Block', '.sc-canvas-bar');
    await select('New block type', 'Narration');
    await press('Insert block', dialog);
    const editor = await evaluate(
      "document.querySelector('.sc-paper textarea').getAttribute('aria-label')",
    );
    const id = editor.slice(5);
    await input(editor, 'First line. Second line.');
    await press('Done');
    await ariaClick('Actions for ' + id);
    await input('Split offset', '11');
    await press('Split here', dialog);
    await verify(
      'Split creates two distinct editable blocks',
      "document.querySelectorAll('.sc-page').length===2 && new Set([...document.querySelectorAll('.sc-page')].map(e=>e.id)).size===2",
    );
    await ariaClick('Actions for ' + id);
    await press('Merge next block', dialog);
    await check(
      'Merge retains the first stable identity and both passages',
      async () =>
        (await shows('#script-row-' + id, 'Second line.')) &&
        (await evaluate("document.querySelectorAll('.sc-page').length===1")),
    );
    await ariaClick('Section actions for Field notes');
    await press('Duplicate section', dialog);
    await verify(
      'Duplicate section owns its own blocks',
      "document.querySelectorAll('.sc-nav-name').length===2 && document.querySelectorAll('.sc-page').length===2",
    );
    await ariaClick('Section actions for Field notes (copy)');
    await press('Move earlier', dialog);
    await check(
      'Reorder changes the canvas and navigator together',
      async () =>
        (await read('.sc-nav-name')) === 'Field notes (copy)' &&
        !(await evaluate("document.querySelector('.sc-page').id")).endsWith(id),
    );
    await press('Create snapshot', '.sc-nav');
    await input('Revision name', 'Ordered field notes');
    await press('Capture snapshot', dialog);
    await check(
      'Snapshot captures the reordered sections',
      async () => await shows('.sc-nav', 'Ordered field notes'),
    );
    await select('Script project', 'tutorial');
    await press('Limitations', '.sc-nav-list');
    await check(
      'Section selection synchronizes navigator, inspector and canvas',
      async () =>
        (await shows(inspector, 'SB-046')) &&
        (await evaluate(
          "document.querySelector('#script-row-SB-046').classList.contains('chosen')",
        )),
    );
    await press('Lexicon (1)', '.sc-lower');
    await cssClick('dialog .sc-record');
    await check(
      'Lexicon exposes the protected pronunciation and its occurrence',
      async () =>
        (await shows(dialog, 'Inspect SB-046')) &&
        (await evaluate(
          "document.querySelector('[aria-label=\"Pronunciation note\"]').value.includes('initials')",
        )),
    );
    await press('Inspect SB-046', dialog);
    await ariaClick('Edit text of SB-046');
    const unedited = await evaluate("document.querySelector('.sc-paper textarea').value");
    await input('Edit SB-046', unedited.replace('VAS', 'Vas'));
    await press('Done');
    await check(
      'Changing a protected term produces a reviewable warning',
      async () => await shows(inspector, 'Protected term changed · VAS'),
    );
    await ariaClick('Undo script edit');
    await check(
      'Undo restores the term and removes the edit warning',
      async () =>
        !(await shows(inspector, 'Protected term changed')) &&
        (await read('#script-row-SB-046 .sc-text')).includes('VAS'),
    );
    await ariaClick('Edit text of SB-046');
    const mixed = await evaluate(
      'window.__scriptArea=document.querySelector(\'[aria-label="Edit SB-046"]\');window.__scriptArea.focus();window.__scriptArea.setSelectionRange(4,4);window.__scriptArea.value',
    );
    await command('Input.imeSetComposition', { text: 'نص', selectionStart: 2, selectionEnd: 2 });
    await command('Input.insertText', { text: 'نص' });
    await delay(130);
    await check(
      'Arabic composition at a mid-line caret keeps the native editor and surrounding English',
      async () =>
        await evaluate(
          'document.activeElement===window.__scriptArea && window.__scriptArea.value===' +
            q(mixed.slice(0, 4) + 'نص' + mixed.slice(4)) +
            ' && window.__scriptArea.selectionStart===6',
        ),
    );
    await key('Escape', 'Escape', 27);
    await press('Focus mode', '.sc-toolbar');
    await verify(
      'Focus mode preserves selection and expands the canvas',
      "document.querySelector('.sc-workspace').classList.contains('focused') && !document.querySelector('.sc-nav') && !!document.querySelector('#script-row-SB-046.chosen')",
    );
    await press('Exit focus', '.sc-toolbar');
    await command('Emulation.setDeviceMetricsOverride', {
      width: 960,
      height: 640,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(200);
    await evaluate("document.querySelector('.sc-heading').scrollIntoView({block:'start'})");
    await verify(
      'Compact layout has no horizontal page overflow and exposes the inspector trigger',
      "document.documentElement.scrollWidth<=innerWidth && document.querySelector('.sc-inspect-trigger').getClientRects().length>0",
    );
    await screenshot('tutorial-960');
    await evaluate("document.querySelector('.sc-inspect-trigger').focus()");
    await key('Enter', 'Enter', 13);
    await check(
      'Keyboard opens the compact inspector for the selected block',
      async () =>
        (await shows('dialog', 'SB-046')) &&
        (await evaluate("document.querySelector('dialog').matches(':modal')")),
    );
    await screenshot('inspector-960');
    await key('Escape', 'Escape', 27);
    await verify(
      'Escape closes the inspector and restores keyboard focus',
      "!document.querySelector('dialog') && document.activeElement.matches('.sc-inspect-trigger')",
    );
    await select('Script project', 'blank');
    await check(
      'Project switch restores the author’s in-session draft',
      async () =>
        (await shows('.sc-nav', 'Field notes')) && (await shows('.sc-pages', 'Second line.')),
    );
  },
);
