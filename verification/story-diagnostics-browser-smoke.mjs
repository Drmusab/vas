import { browserSuite } from './workspace-browser-harness.mjs';
await browserSuite(
  {
    name: 'story-diagnostics',
    version: 'v6',
    route: '/pre-production/story/story-diagnostics',
    selector: '.sd-workspace[data-hydrated="true"]',
    port: 5198,
    debugPort: 9244,
    height: 1000,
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
    const verify = (name, exp) => check(name, () => evaluate(exp));
    const close = () => ariaClick('Close Story Diagnostics dialog');
    const choose = async (id) => {
      await evaluate(
        '(()=>{const b=[...document.querySelectorAll(".sd-finding")].find(b=>b.innerText.includes(' +
          JSON.stringify(id) +
          '));if(!b)throw Error("Missing finding");b.click()})()',
      );
      await delay(150);
    };
    const note = async (text = 'Reviewed the supplied source and editorial context.') =>
      input('Review rationale', text);
    const scoped = async (selector, label) => {
      await evaluate(
        '(()=>{const b=[...document.querySelectorAll(' +
          JSON.stringify(selector + ' button') +
          ')].find(b=>b.textContent.trim().startsWith(' +
          JSON.stringify(label) +
          '));if(!b||b.disabled)throw Error("Unavailable action: "+' +
          JSON.stringify(label) +
          ');b.click()})()',
      );
      await delay(170);
    };
    await navigate();
    await verify(
      'Canonical shell renders seven findings and connected primary panels',
      'document.querySelectorAll(".sd-queue li").length===7&&document.querySelector(".breadcrumbs").innerText.includes("Story Intelligence")&&document.querySelector(".sd-primary-grid").children.length===3',
    );
    await verify(
      'Desktop panels fit without horizontal overflow',
      'document.documentElement.scrollWidth<=innerWidth&&getComputedStyle(document.querySelector(".sd-inspector-host")).display!=="none"',
    );
    await screenshot('valley-1440');
    await verify(
      'Fixture distinguishes stale, missing source, and approved draft states',
      'document.querySelector(".sd-queue").innerText.includes("source-unavailable")&&document.querySelector(".sd-queue").innerText.includes("stale")&&document.querySelector(".sd-filters").innerText.includes("1 approved")',
    );
    await input('Search diagnostic findings', 'DI-00423');
    await verify(
      'Queue search uses stable IDs',
      'document.querySelectorAll(".sd-queue li").length===1&&document.querySelector(".sd-queue").innerText.includes("Repeated explanation")',
    );
    await input('Search diagnostic findings', '');
    await select('Severity filter', 'high');
    await verify(
      'Severity filter retains two high findings',
      'document.querySelectorAll(".sd-queue li").length===2',
    );
    await select('Severity filter', 'All');
    await select('Sort findings', 'Evidence strength');
    await verify(
      'Evidence sorting places strong support first',
      'document.querySelector(".sd-queue li").innerText.includes("Setup without payoff")',
    );
    await select('Sort findings', 'Priority');
    await choose('DI-00425');
    await verify(
      'Selection synchronizes evidence, inspector and repair options',
      'document.querySelector(".sd-primary-grid>section:nth-child(2)").innerText.includes("DI-00425")&&document.querySelector(".sd-inspector-host").innerText.includes("Claim stronger than source")&&document.querySelector(".sd-analysis>details:last-child").innerText.includes("Qualify Claim")',
    );
    await choose('DI-00421');
    await cssClick('.sd-context>button:first-child');
    await verify(
      'Before context seeks its original source interval',
      'document.querySelector(".sd-context>button.sd-active").innerText.includes("Before")&&document.querySelector(".sd-seek+small").innerText.includes("05:58")',
    );
    await click('Expand selected quote');
    await verify(
      'Anchor inspector preserves timestamp and snapshot label',
      'document.querySelector("dialog").innerText.includes("05:58–06:20")&&document.querySelector("dialog").innerText.includes("Illustrative snapshot")',
    );
    await close();
    await click('Confirm');
    await click('Record decision');
    await verify(
      'Empty review rationale is rejected in the dialog',
      'document.querySelector("dialog [role=alert]").innerText.includes("required")',
    );
    await note();
    await click('Record decision');
    await verify(
      'Human confirmation updates canonical disposition',
      'document.querySelector(".sd-inspector-host").innerText.includes("confirmed")',
    );
    await click('Simulate repair');
    await verify(
      'Sandbox receipt records partial result and regression without claiming resolution',
      'document.querySelector("dialog").innerText.includes("partial")&&document.querySelector("dialog").innerText.includes("New regressions: 2")&&document.querySelector("dialog").innerText.includes("awaiting actual revision")',
    );
    await screenshot('sandbox-receipt');
    await close();
    await verify(
      'Source wording survives simulation and regression appears separately',
      'document.querySelector(".sd-context").innerText.includes("certain to succeed")&&document.querySelector(".sd-records").innerText.includes("QA03")&&document.querySelector(".sd-inspector-host").innerText.includes("confirmed")',
    );
    await click('Approve draft');
    await note('Approve this draft for a downstream editorial preview.');
    await click('Approve proposal');
    await click('Prepare handoff');
    await click('Create handoff preview');
    await verify(
      'Handoff captures IDs and is explicitly unsent',
      'document.querySelector("dialog").innerText.includes("Handoff Preview — Not Sent")&&document.querySelector("dialog pre").innerText.includes("approvalEventId")&&document.querySelector("dialog pre").innerText.includes("valley-r1")',
    );
    await close();
    await scoped('.sd-repairs>article:first-child', 'Edit');
    await input('Requested change', 'A revised local bridge request.');
    await click('Save proposal');
    await verify(
      'Proposal edit saves and invalidates its approval',
      '!document.querySelector("dialog[open]")&&document.querySelector(".sd-repairs>article:first-child").innerText.includes("draft")',
    );
    await click('Prepare handoff');
    await click('Create handoff preview');
    await verify(
      'Editing invalidates approval and blocks stale handoff authorization',
      'document.querySelector("dialog [role=alert]").innerText.includes("approval")',
    );
    await close();
    await click('Compare repairs');
    await verify(
      'Comparison presents three alternatives with scope and uncertainty',
      'document.querySelectorAll("dialog .sd-compare>article").length===3&&document.querySelector("dialog").innerText.includes("Cannot solve")',
    );
    await close();
    await click('Review hypothesis');
    await note('Use the missing bridge as a planning hypothesis.');
    await click('Record hypothesis review');
    await verify(
      'Cause review is a planning state',
      'document.querySelector(".sd-cause-graph").innerText.includes("accepted for planning")',
    );
    await select('Source revision', 'valley-r2');
    await verify(
      'Source revision change marks capture stale and triggers debt reconsideration',
      'document.querySelector(".sd-inspector-host").innerText.includes("stale")&&document.querySelector(".sd-records").innerText.includes("triggered")',
    );
    await click('Reassess source');
    await note('Compared the revised conclusion to original anchors.');
    await click('Capture current references');
    await verify(
      'Explicit reassessment reopens the finding',
      'document.querySelector(".sd-inspector-host").innerText.includes("reopened")&&document.querySelector(".sd-inspector-host").innerText.includes("current")',
    );
    await click('Import report');
    await click('Validate report');
    await verify(
      'Equivalent imported suggestion is deduplicated',
      'document.querySelector("dialog").innerText.includes("0 accepted · 1 duplicates")',
    );
    await close();
    await scoped('.sd-council', 'Context Guard');
    await click('Validate report');
    await verify(
      'Conflicting interpretation remains an alternative',
      'document.querySelector("dialog").innerText.includes("1 accepted · 0 duplicates · 1 alternatives")',
    );
    await click('Import validated candidates');
    await verify(
      'Imported alternative enters canonical queue as unverified',
      'document.querySelectorAll(".sd-queue li").length===8&&document.querySelector(".sd-queue").innerText.includes("Alternative diagnosis")',
    );
    await choose('DI-00421');
    await click('Mark intentional');
    await input('Creative intention', 'Preserve the open question.');
    await note('Keep the timing choice, without accepting factual certainty.');
    await input('Reconsider condition', 'When the opening or reveal changes.');
    await click('Record intentional exception');
    await verify(
      'Intent creates scoped exception and leaves related factual diagnosis open',
      'document.querySelector(".sd-inspector-host").innerText.includes("intentional exception")&&[...document.querySelectorAll(".sd-finding")].find(x=>x.innerText.includes("DI-00425")).innerText.includes("suspected")',
    );
    await click('Undo');
    await verify(
      'Undo restores prior review and keeps regression receipts',
      'document.querySelector(".sd-inspector-host").innerText.includes("reopened")&&document.querySelector(".sd-records").innerText.includes("QA03")',
    );
    await click('Review history');
    await verify(
      'Audit retains original and compensating actions',
      'document.querySelector("dialog").innerText.includes("Compensating undo")&&document.querySelector("dialog").innerText.includes("Preserve")===false',
    );
    await close();
    await input('Search diagnostic findings', 'zz-unmatched');
    await verify(
      'Empty queue provides an explicit reset action',
      'document.querySelector(".sd-empty").innerText.includes("Reset filters")',
    );
    await click('Reset filters');
    await evaluate('document.querySelector(".sd-finding").focus()');
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'ArrowDown',
      code: 'ArrowDown',
    });
    await command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowDown', code: 'ArrowDown' });
    await delay(150);
    await verify(
      'Arrow navigation selects and focuses another canonical finding',
      'document.activeElement.classList.contains("sd-finding")&&document.activeElement.getAttribute("aria-pressed")==="true"',
    );
    await evaluate(
      '[...document.querySelectorAll(".sd-sort button")].find(x=>x.innerText==="Ranking policy").focus()',
    );
    await click('Ranking policy');
    await command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape' });
    await command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape' });
    await delay(150);
    await verify(
      'Escape closes modal and returns keyboard focus',
      '!document.querySelector("dialog[open]")&&document.activeElement.innerText==="Ranking policy"',
    );
    await select('Diagnostic project', 'vsa');
    await verify(
      'Secondary genre reuses mixed-language source content',
      'document.querySelector(".sd-project").innerText.includes("Technical fixture")',
    );
    await choose('DI-00422');
    await verify(
      'Arabic and English source text is direction-aware',
      'document.querySelector(".sd-context .sd-flagged [dir=auto]").innerText.includes("التفويض")',
    );
    await cssClick('.sd-workspace > details > summary');
    await select('Narrative overlay', 'Repetition clusters');
    await cssClick('.sd-xray button');
    await verify(
      'X-ray repetition marker selects the canonical diagnosis',
      'document.querySelectorAll(".sd-xray button").length===1 && document.querySelector(".sd-inspector-host").innerText.includes("Repeated explanation")',
    );
    await scoped('.sd-council', 'Source Auditor');
    await verify(
      'Contextual council recommendation uses the selected finding',
      'JSON.parse(document.querySelector("dialog textarea").value).recommendation.findingId==="DI-00423"',
    );
    await close();
    await click('Run local checks');
    await verify(
      'Local rule review exposes deterministic limitations',
      'document.querySelector("dialog").innerText.includes("not-testable")&&document.querySelector("dialog").innerText.includes("QA04")',
    );
    await close();
    await click('Export QA');
    await click('Download QA JSON');
    await verify(
      'Export action reports success with local snapshot',
      'document.querySelector(".sd-feedback").innerText.includes("Exported")',
    );
    await close();
    await select('Diagnostic project', 'valley');
    await verify(
      'Switching project retains local review session',
      'document.querySelectorAll(".sd-queue li").length===8&&document.querySelector(".sd-records").innerText.includes("QA03")',
    );
    await command('Emulation.setDeviceMetricsOverride', {
      width: 960,
      height: 640,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(250);
    await verify(
      '960 by 640 layout uses inspector drawer without horizontal overflow',
      'document.documentElement.scrollWidth<=innerWidth&&getComputedStyle(document.querySelector(".sd-inspector-host")).display==="none"&&getComputedStyle(document.querySelector(".sd-inspector-trigger")).display!=="none"',
    );
    await screenshot('compact-960');
    await cssClick('.sd-inspector-trigger');
    await verify(
      'Compact inspector opens with functioning close control',
      'document.querySelector(".sd-inspector-host").classList.contains("sd-open")&&getComputedStyle(document.querySelector(".sd-inspector-host")).display!=="none"',
    );
    await ariaClick('Close diagnostic inspector');
    await navigate('/media-intelligence/story/story-diagnostics?project=valley#review');
    await verify(
      'Legacy deep link preserves query and hash and redirects canonically',
      'location.pathname==="/pre-production/story/story-diagnostics"&&location.search==="?project=valley"&&location.hash==="#review"',
    );
  },
);
