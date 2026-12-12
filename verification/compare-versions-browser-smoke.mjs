import { browserSuite } from './workspace-browser-harness.mjs';
await browserSuite(
  {
    name: 'compare-versions',
    version: 'v5',
    route: '/pre-production/story/compare-versions',
    selector: '.cv-workspace[data-hydrated="true"]',
    port: 5199,
    debugPort: 9245,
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
    delay,
    screenshot,
  }) => {
    const verify = (title, source) => check(title, () => evaluate(source));
    const sees = (title, sel, content) =>
      verify(
        title,
        'document.querySelector(' +
          JSON.stringify(sel) +
          ').innerText.includes(' +
          JSON.stringify(content) +
          ')',
      );
    const close = () => ariaClick('Close comparison dialog');
    async function decision(button, note) {
      await click(button);
      await input('Editorial rationale', note);
      await click('Record decision');
    }
    await navigate();
    await verify(
      'Desktop canvas, rail, inspector and five immutable snapshots share the canonical shell',
      '!!document.querySelector(".breadcrumbs")&&document.querySelectorAll(".cv-version-list button").length===5&&document.querySelectorAll(".cv-split article").length===2&&getComputedStyle(document.querySelector(".cv-inspector")).display!=="none"',
    );
    await verify(
      'Desktop has no document-wide horizontal overflow',
      'document.documentElement.scrollWidth<=innerWidth',
    );
    await sees(
      'Both sides select the moved finding',
      '.cv-inspector',
      'Scientific finding moved 4 → 3',
    );
    await verify(
      'Original and proposed texts have explicit insertions and deletions',
      '!!document.querySelector(".cv-split del")&&!!document.querySelector(".cv-split ins")',
    );
    await screenshot('valley-1440');
    await select('Filter change type', 'Merged');
    await cssClick('.cv-ledger-scroll tbody button');
    await verify(
      'Selecting a filtered ledger row synchronizes the merge and both source beats',
      'document.querySelector(".cv-inspector").innerText.includes("B-06 · B-07 · B-06M")&&document.querySelector(".cv-split").innerText.includes("B-06 + B-07")',
    );
    await select('Filter change type', 'All');
    await ariaClick('Select left B-04');
    await click('Promise and payoff unchanged ↗');
    await sees('Promise comparison exposes its declared payoff', 'dialog', 'Payoff B-08');
    await close();
    await cssClick('.cv-lineage button');
    await sees(
      'Diagnostic provenance opens the actual fixture record',
      'dialog',
      'Diagnostic finding',
    );
    await close();
    await click('History');
    await click('CV-example-valley-P1 · Handoff Preview — Not Sent');
    await sees(
      'Archived example receipt remains inspectable',
      'dialog',
      'Preview the new order with the qualified baseline excerpt.',
    );
    await close();
    await click('Review options');
    await input('Editorial rationale', 'Check placement against the original field log.');
    await click('Record decision');
    await decision('✓ Accept change', 'Introduce the finding before the field log.');
    await sees(
      'Independent structural acceptance reaches the inspector',
      '.cv-inspector',
      'Accepted',
    );
    await click('Undo');
    await sees('Undo restores Needs review', '.cv-inspector', 'Needs review');
    await click('Redo');
    await sees('Redo restores acceptance', '.cv-inspector', 'Accepted');
    await click('Textual');
    await input('Search changes', 'B-04');
    await sees(
      'Search and layer filter synchronize with inspector',
      '.cv-inspector',
      'Rewritten passage',
    );
    await decision('Reject change', 'The field log supports the qualified wording.');
    await click('Unified diff');
    await verify(
      'Unified diff preserves both edit directions',
      '!!document.querySelector(".cv-unified ins")&&!!document.querySelector(".cv-unified del")',
    );
    await select('Diff detail', 'Sentences');
    await click('Semantic');
    await decision('Request verification', 'Ask Research to check the retained claim.');
    await sees(
      'Interpretation requests remain reviewable hypotheses',
      '.cv-inspector',
      'Request verification',
    );
    await click('Preview adoption plan');
    await sees('Selective plan passes dependency validation', 'dialog', 'Adoption Plan Ready');
    await verify(
      'Preview puts B-04 third and preserves uncertainty',
      'document.querySelectorAll("dialog ol li")[2].innerText.includes("B-04")&&document.querySelectorAll("dialog ol li")[2].innerText.includes("suggest a possible relationship")&&!document.querySelectorAll("dialog ol li")[2].innerText.includes("proves")',
    );
    await input('Handoff rationale', 'Prepare the approved move for Script.');
    await click('Create handoff preview');
    await sees('Handoff receipt carries unsent status', 'dialog', 'Handoff Preview — Not Sent');
    await sees('Handoff retains source revisions', 'dialog', 'valley-r21 → valley-r22');
    await close();
    await click('History');
    await sees('Review history preserves transitions', 'dialog', 'Needs review → Accepted');
    await sees('History retains the selective handoff', 'dialog', 'CV-1-P1');
    await close();
    await cssClick('[aria-label="Blind compare"]');
    await verify(
      'Blind mode removes labels and dates from the version stack',
      '!document.querySelector(".cv-stack").innerText.includes("2026")&&!document.querySelector(".cv-stack").innerText.includes("v2.1")&&document.querySelector(".cv-stack").innerText.includes("Version A")',
    );
    await sees(
      'Blind view preserves semantic review warnings',
      '.cv-inspector',
      'Potential meaning shift',
    );
    await select('Blind preference', 'Version A');
    await cssClick('[aria-label="Blind compare"]');
    await sees('Reveal maps preference back to a named snapshot', '.cv-notice', 'v2.1');
    await click('Three-way compare');
    await click('Calculate branch differences');
    await verify(
      'Declared ancestry yields edit-edit and delete-edit conflicts',
      'document.querySelector("dialog").innerText.includes("edit-edit")&&document.querySelector("dialog").innerText.includes("delete-edit")',
    );
    await cssClick('dialog .cv-list-row');
    await select('Conflict resolution', 'Keep base');
    await input('Conflict rationale', 'Keep the qualified common-ancestor wording.');
    await click('Record resolution');
    await sees('Resolution updates the local merge plan', 'dialog', 'Keep base');
    await close();
    await select('Select candidate', 'valley-branch');
    await verify(
      'Branch switch rebuilds the session without transferring decisions',
      'document.querySelector(".cv-stack").innerText.includes("0 decisions")&&document.querySelector(".cv-feedback").innerText.includes("outstanding changes")',
    );
    await click('History');
    await sees('Previous decisions survive in archived pair', 'dialog', 'Archived pair');
    await close();
    await select('Select candidate', 'valley-22');
    await input('Search changes', 'Alignment needs review');
    await click('Resolve alignment');
    await input('Alignment rationale', 'The field note is the successor to the sidebar.');
    await click('Confirm correspondence');
    await sees(
      'Human correspondence recalculates alignment and filter results',
      '.cv-center',
      'No changes match',
    );
    await click('Clear filters');
    await select('Rail grouping', 'Chapter');
    await select('Rail change type', 'Split');
    await verify(
      'Chapter rail limits both sequences to split members',
      'document.querySelectorAll(".cv-rail-track button").length===3',
    );
    await select('Rail change type', 'All');
    await click('Snapshot');
    await input('Snapshot label', 'Editorial checkpoint');
    await cssClick('dialog label.cv-inline input[type="checkbox"]');
    await click('Create local snapshot');
    await sees('A successor flags the active session as stale', '.cv-stack', 'Stale');
    await decision('✓ Accept change', 'Keep this placement.');
    await click('Preview adoption plan');
    await verify(
      'Superseded comparisons block handoff',
      '[...document.querySelectorAll("dialog button")].find(b=>b.textContent.trim()==="Create handoff preview").disabled',
    );
    await close();
    await select('Comparison project', 'vsa');
    await click('Split view');
    await ariaClick('Select left B-01');
    await sees('Technical demo preserves Arabic source text', 'dialog', 'تفويض');
    await close();
    await command('Emulation.setDeviceMetricsOverride', {
      width: 960,
      height: 640,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(200);
    await verify(
      'Compact shell fits viewport and exposes inspector drawer',
      'document.documentElement.scrollWidth<=innerWidth&&getComputedStyle(document.querySelector(".cv-inspector")).display==="none"&&document.querySelector(".cv-inspector-trigger").offsetWidth>0',
    );
    await cssClick('.cv-stack summary');
    await verify(
      'Compact version list can collapse while pair selectors stay available',
      '!document.querySelector(".cv-stack details").open&&document.querySelector("[aria-label=\\"Select candidate\\"]").offsetWidth>0',
    );
    await screenshot('technical-960');
    await evaluate('document.querySelector(".cv-inspector-trigger").focus()');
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
    await delay(150);
    await verify(
      'Keyboard opens modal inspector and focuses its controls',
      '!!document.querySelector("dialog[open].drawer")&&document.querySelector("dialog").contains(document.activeElement)',
    );
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Escape',
      code: 'Escape',
      windowsVirtualKeyCode: 27,
    });
    await delay(150);
    await verify(
      'Escape closes inspector and returns focus to its opener',
      '!document.querySelector("dialog[open]")&&document.activeElement.matches(".cv-inspector-trigger")',
    );
    await select('Comparison project', 'valley');
    await sees('Returning to a project restores its local review', '.cv-stack', 'Stale');
  },
);
