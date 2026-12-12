import { browserSuite } from './workspace-browser-harness.mjs';
await browserSuite(
  {
    name: 'key-moments',
    version: 'v7',
    route: '/pre-production/story/key-moments',
    selector: '.km-workspace[data-hydrated="true"]',
    port: 5196,
    debugPort: 9242,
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
    select,
    input,
    checkbox,
    delay,
    screenshot,
  }) => {
    const close = () => ariaClick('Close inspector');
    const verify = (label, expr) => check(label, () => evaluate(expr));
    const prefix = async (s) => {
      await evaluate(
        "(()=>{const el=[...document.querySelectorAll('dialog[open] button,.km-workspace button')].find(e=>e.offsetWidth&&e.innerText.trim().startsWith(" +
          JSON.stringify(s) +
          "));if(!el||el.disabled)throw Error('Unavailable button');el.click()})()",
      );
      await delay(160);
    };
    await navigate();
    await verify(
      'Canonical link, selected preview, passport, local context and atlas agree',
      "document.querySelector('nav a.active').href.endsWith('/story/key-moments')&&document.querySelector('[data-preview]').dataset.preview==='KM-024'&&document.querySelector('[data-passport]').dataset.passport==='KM-024'&&document.querySelector('.km-mark.active').title.includes('08:12')&&document.querySelector('.km-secondary').innerText.includes('07:49–08:12')",
    );
    await screenshot('documentary-1440');
    await evaluate("document.querySelector('#km-row-KM-024').focus()");
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'ArrowDown',
      code: 'ArrowDown',
      windowsVirtualKeyCode: 40,
    });
    await command('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'ArrowDown',
      code: 'ArrowDown',
      windowsVirtualKeyCode: 40,
    });
    await delay(100);
    await verify(
      'Arrow keys move shared selection and focus together',
      "document.activeElement.id==='km-row-KM-031'&&document.querySelector('[data-preview]').dataset.preview==='KM-031'",
    );
    await click('Review queue');
    await verify(
      'Queue places moments needing context first',
      "document.querySelector('.km-queue-row').innerText.includes('Critical claim clarified')",
    );
    await cssClick('.km-queue-row');
    await verify(
      'Queue opens the selected review',
      "document.querySelector('dialog').innerText.includes('KM-024')",
    );
    await close();
    await click('Filters');
    await checkbox('With review findings');
    await verify(
      'Warning filter is derived from context and source conditions',
      "document.querySelectorAll('.km-select').length===2",
    );
    await checkbox('With review findings');
    await click('Filters');
    await click('Gallery');
    await ariaClick('Select KM-031');
    await verify(
      'Gallery selects the same canonical candidate',
      "document.querySelector('.gallery')&&document.querySelector('[data-selected]').dataset.selected==='KM-031'",
    );
    await click('Atlas');
    await ariaClick('Candidates · Critical claim clarified · 08:12–08:36');
    await click('Lanes');
    await checkbox('Flags');
    await ariaClick('Zoom in');
    await click('Fit');
    await input('Source playhead', '80000');
    await verify(
      'Seeking in source time preserves selection',
      "document.querySelector('[data-selected]').dataset.selected==='KM-024'&&document.querySelector('.km-scrub b').textContent==='01:20'",
    );
    await click('List');
    await input('Search moments', 'no real match');
    await verify(
      'Empty filter has a recovery action',
      "document.querySelector('.km-empty').innerText.includes('Clear filters')",
    );
    await click('Clear filters');
    await click('Review decision');
    await input('Decision rationale', 'Review the complete passage.');
    await click('Record decision');
    await select('Decision', 'approved');
    await input('Decision rationale', 'Evaluate the original source.');
    await verify(
      'Annotated omission blocks approval',
      "[...document.querySelectorAll('dialog button')].find(e=>e.textContent.trim()==='Record decision').disabled&&document.querySelector('dialog').innerText.includes('Qualification excluded')",
    );
    await prefix('Inspect cut variants');
    await cssClick('.km-choice:nth-child(3)');
    await input('Cut notes', 'Retain the eyewitness qualification.');
    await click('Save cut draft');
    await verify(
      'Counterfactual preview includes the annotated qualification',
      "document.querySelector('dialog').innerText.includes('Included · evidence')&&document.querySelector('dialog').innerText.includes('73s')",
    );
    await prefix('Editorial review');
    await select('Decision', 'approved');
    await input('Decision rationale', 'Use full context and identify the outstanding claim.');
    await checkbox('Acknowledge advisory findings');
    await click('Record decision');
    await verify(
      'Human approval writes review history',
      "document.querySelector('dialog').innerText.includes('in review → approved')",
    );
    await close();
    await verify(
      'Approval updates portfolio count',
      "document.querySelector('.km-portfolio').innerText.includes('2 approved')",
    );
    await click('Handoff draft');
    await input('Handoff notes', 'Keep the scope statement.');
    await click('Prepare handoff draft');
    await cssClick('dialog details summary');
    await verify(
      'Studio draft previews the approved source and cut snapshot',
      "document.querySelector('dialog').innerText.includes('Handoff Draft — Not Sent')&&document.querySelector('dialog').innerText.includes('Qualified cut v2')&&document.querySelector('dialog').innerText.includes('KM-024-span-2')",
    );
    await close();
    await prefix('Current');
    await click('Simulate revision');
    await verify(
      'Mock source change separates approval and freshness',
      "document.querySelector('dialog').innerText.includes('Needs revalidation')&&document.querySelector('dialog').innerText.includes('Editorial status · approved')",
    );
    await input('Decision rationale', 'Checked asset revision two.');
    await click('Record revalidation');
    await close();
    await click('Handoff draft');
    await cssClick('dialog details summary');
    await verify(
      'Historical handoff remains flagged for review',
      "document.querySelector('dialog').innerText.includes('Requires new review')",
    );
    await close();
    await click('Compare');
    await select('Candidate 2', 'KM-053');
    await input('Editorial purpose', 'Close the story');
    await select('Preferred candidate', 'KM-053');
    await input('Comparison rationale', 'Returns to the opening question.');
    await click('Record preference');
    await verify(
      'Comparator records the reason for a local preference',
      "document.querySelector('dialog .km-dialog-body>p.km-inset').innerText.includes('KM-053')",
    );
    await close();
    await prefix('Editorial AI Council');
    await cssClick('dialog details summary');
    await input('Review note doc-rec-0', 'Prepare the link for editorial discussion.');
    await click('Accept into draft');
    await verify(
      'Accepted council advice produces an unapplied draft',
      "document.querySelector('dialog').innerText.includes('accepted')&&document.querySelector('dialog').innerText.includes('proposal-')",
    );
    await close();
    await click('Undo');
    await prefix('Editorial AI Council');
    await verify(
      'Undo removes only the recommendation review',
      "document.querySelector('dialog').innerText.includes('Clarify the audience promise · pending')",
    );
    await close();
    await click('Redo');
    await prefix('Skill descriptors');
    await verify(
      'Ten descriptor records are visibly simulated',
      "document.querySelectorAll('dialog details').length===10&&document.querySelector('dialog').innerText.includes('Connections are unavailable')",
    );
    await close();
    await prefix('Moment Constellations');
    await prefix('Open Expectation breaks');
    await verify(
      'Related passport opens with the matching source identity',
      "document.querySelector('dialog [data-passport]').dataset.passport==='KM-001'",
    );
    await close();
    await click('Import candidates');
    await click('Import fixture candidate');
    await verify(
      'Imported source range joins the registry',
      "document.querySelectorAll('.km-select').length===6&&document.querySelector('.km-preview').innerText.includes('Opening setup')",
    );
    await click('Import candidates');
    await input('Candidate title', 'A second opening');
    await click('Create manual candidate');
    await verify(
      'Manual mark and portfolio multi-selection use stable IDs',
      "document.querySelectorAll('.km-select').length===7&&document.querySelector('.km-passport h3').innerText==='A second opening'",
    );
    await cssClick('.km-row.active input');
    await verify(
      'Portfolio counts the checked subset',
      "document.querySelector('.km-donut strong').innerText==='1'",
    );
    await select('Moment project', 'vsa');
    await verify(
      'Technical fixture displays its own bilingual passage',
      "document.querySelector('.km-preview').innerText.includes('تحديد')&&!document.querySelector('.km-preview').innerText.includes('Reference still')",
    );
    await select('Moment project', '500');
    await verify(
      '500 records render in bounded library pages',
      "document.querySelectorAll('.km-select').length===40&&document.querySelector('.km-library .km-heading small').innerText==='500 / 500'",
    );
    await click('Show more moments');
    await verify(
      'Additional candidates remain reachable',
      "document.querySelectorAll('.km-select').length===80",
    );
    await select('Moment project', 'doc');
    await verify(
      'Returning to a project restores edits and selection',
      "document.querySelector('.km-passport h3').innerText==='A second opening'&&document.querySelectorAll('.km-select').length===7",
    );
    await command('Emulation.setDeviceMetricsOverride', {
      width: 960,
      height: 640,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(210);
    await verify(
      'Minimum window fits the document and collapses secondary content',
      "document.documentElement.scrollWidth<=innerWidth+1&&getComputedStyle(document.querySelector('.km-chart-body')).display==='none'&&getComputedStyle(document.querySelector('.km-desktop-passport')).display==='none'",
    );
    await screenshot('workspace-960');
    await evaluate("document.querySelector('.km-drawer-toggle').focus()");
    await cssClick('.km-drawer-toggle');
    await verify(
      'Small window provides a keyboard-accessible passport',
      "document.querySelector('dialog').open&&document.querySelector('dialog').contains(document.activeElement)&&document.querySelector('dialog').innerText.includes('Review decision')",
    );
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
    await delay(100);
    await verify(
      'Escape dismisses the modal inspector',
      "!document.querySelector('dialog[open]')&&document.activeElement.classList.contains('km-drawer-toggle')",
    );
  },
);
