import { browserSuite } from './workspace-browser-harness.mjs';
await browserSuite(
  {
    name: 'teaching-flow',
    version: 'v4',
    route: '/pre-production/story/teaching-flow',
    selector: '.tf-workspace[data-hydrated="true"]',
    port: 5197,
    debugPort: 9243,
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
    const verify = (name, expression) => check(name, () => evaluate(expression));
    const close = () => ariaClick('Close Teaching Flow dialog');
    const field = async (name, value) => {
      await evaluate(
        '(()=>{const l=[...document.querySelectorAll("dialog[open] label")].find(l=>l.childNodes[0]?.textContent.trim().startsWith(' +
          JSON.stringify(name) +
          '));const e=l?.querySelector("input,textarea,select");if(!e)throw Error("Field unavailable: "+' +
          JSON.stringify(name) +
          ');e.value=' +
          JSON.stringify(value) +
          ';e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}));})()',
      );
      await delay(100);
    };
    const scopedClick = async (selector, text) => {
      await evaluate(
        '(()=>{const b=[...document.querySelectorAll(' +
          JSON.stringify(selector + ' button') +
          ')].find(b=>b.innerText.trim()===' +
          JSON.stringify(text) +
          ');if(!b||b.disabled)throw Error("Unavailable scoped button");b.click()})()',
      );
      await delay(160);
    };
    await navigate();
    await verify(
      'Canonical workspace and derived VSA counts render',
      'document.querySelector(".tf-metrics").innerText.includes("08:36")&&document.querySelectorAll(".tf-journey>li").length===6&&document.querySelector(".tf-objectives").innerText.includes("Transfer the idea")',
    );
    await verify(
      'Desktop has three primary panels without horizontal overflow',
      'document.querySelectorAll(".tf-primary>.tf-panel").length===3&&document.documentElement.scrollWidth<=innerWidth',
    );
    await screenshot('vsa-1440');
    await cssClick('.tf-objective-select');
    await verify(
      'Objective selection highlights the mapped stage and inspector',
      'document.querySelector(".tf-journey .tf-selected").innerText.includes("Core Explanation")&&document.querySelector(".tf-primary>.tf-panel:last-child").innerText.includes("Core Explanation")',
    );
    await ariaClick('Move Core Explanation later');
    await verify(
      'Reorder updates cumulative planned intervals',
      'document.querySelectorAll(".tf-journey>li")[1].innerText.includes("Worked Example")&&document.querySelectorAll(".tf-journey>li")[2].innerText.includes("01:54")',
    );
    await click('Undo');
    await verify(
      'Undo restores sequence without restoring old revision',
      'document.querySelectorAll(".tf-journey>li")[1].innerText.includes("Core Explanation")&&document.querySelector(".tf-context").innerText.includes("flow r3")',
    );
    await click('Redo');
    await click('Undo');
    await input('Search teaching flow', 'no possible match');
    await verify(
      'Search has a meaningful empty objective state',
      'document.querySelector(".tf-objectives").innerText.includes("No objectives match")',
    );
    await input('Search teaching flow', '');
    await select('Teaching review status', 'Approved');
    await verify(
      'Status filtering applies to objective records',
      'document.querySelectorAll(".tf-objectives article").length===0',
    );
    await select('Teaching review status', 'All');
    await ariaClick('Edit objective Transfer the idea to a new scenario');
    await evaluate(
      '(()=>{const f=[...document.querySelectorAll("dialog fieldset")].find(f=>f.querySelector("legend").textContent==="Linked teaching units");[...f.querySelectorAll("label")].find(l=>l.innerText.includes("Transfer Task")).querySelector("input").click()})()',
    );
    await click('Save local changes');
    await verify(
      'Objective association updates the coverage numerator',
      'document.querySelector(".tf-metrics>div").innerText.replace(/\\s/g,"").startsWith("4/4")',
    );
    await ariaClick('Edit unit Core Explanation');
    await field('Editorial notes', 'توضيح الآلية — explain the decision boundary.');
    await click('Save local changes');
    await verify(
      'Mixed Arabic and English content remains direction-aware',
      'document.querySelector(".tf-stage-notes[dir=auto]").getAttribute("dir")==="auto"&&document.querySelector(".tf-journey").innerText.includes("توضيح الآلية")',
    );
    await navigate();
    await click('Run Teaching Review');
    await verify(
      'Local review exposes stable IDs, rule basis and suggestions',
      '!!document.querySelector("[data-finding=\\"TF03:u2:authority\\"]")&&document.querySelector("dialog").innerText.includes("not known, explained earlier")',
    );
    await scopedClick('[data-finding="TF03:u2:authority"]', 'Create improvement proposal');
    const p = await evaluate(
      '[...document.querySelectorAll("[data-proposal]")].at(-1).dataset.proposal',
    );
    await input('Decision rationale ' + p, 'Inspected source anchor and the missing prerequisite.');
    await scopedClick('[data-proposal="' + p + '"]', 'Submit for review');
    await scopedClick('[data-proposal="' + p + '"]', 'Approve');
    await scopedClick('[data-proposal="' + p + '"]', 'Apply approved change locally');
    await verify(
      'Approved repair changes local concepts and retains decision history',
      'document.querySelector("[data-proposal=\\"' +
        p +
        '\\"]").innerText.includes("Applied locally")',
    );
    await scopedClick('[data-proposal="' + p + '"]', 'Prepare handoff preview');
    await verify(
      'Handoff is a versioned preview containing planned units and source versions',
      'document.querySelector("dialog").innerText.includes("Preview Only — Not Sent")&&document.querySelector("dialog").innerText.includes("TF-H")',
    );
    await screenshot('handoff-preview');
    await close();
    await click('Run Teaching Review');
    await verify(
      'Re-running review clears repaired prerequisite findings',
      '!document.querySelector("[data-finding=\\"TF03:u2:authority\\"]")',
    );
    await close();
    await click('Decision history');
    await verify(
      'Human approval rationale remains auditable',
      'document.querySelector("dialog").innerText.includes("Inspected source anchor and the missing prerequisite.")&&document.querySelector("dialog").innerText.includes("Local producer")',
    );
    await close();
    await ariaClick('Select teaching unit Prior Knowledge');
    await scopedClick(
      '.tf-primary>.tf-panel:last-child',
      'Inspect ' +
        (await evaluate(
          'document.querySelector(".tf-primary>.tf-panel:last-child .tf-wide").innerText.match(/Inspect (\\d+)/)[1]',
        )) +
        ' source anchors ↗',
    ).catch(async () => {
      await cssClick('.tf-primary>.tf-panel:last-child .tf-wide');
    });
    await verify(
      'Source inspector separates planned time and original source intervals',
      'document.querySelector("dialog").innerText.includes("Original source interval")&&document.querySelector("dialog").innerText.includes("Captured r")',
    );
    await click('Simulate source revision');
    await close();
    await click('Inspect handoff drafts');
    await verify(
      'Changed source revision flags historical handoff freshness',
      'document.querySelector("dialog").innerText.includes("Historical — needs revalidation")',
    );
    await close();
    await click('Compare Flow');
    await verify(
      'What-if Lab presents isolated A and B alternatives with planning tradeoffs',
      'document.querySelector("dialog").innerText.includes("A · Current sequence")&&document.querySelector("dialog").innerText.includes("B · Definition first")&&document.querySelector("dialog").innerText.includes("Prerequisite gaps")',
    );
    await field('Comparison pattern', 'Segmented explanation');
    await verify(
      'Segmentation adds a seventh unit while retaining total planned time',
      'document.querySelectorAll("dialog .tf-two section:nth-child(2)>ol>li").length===7&&document.querySelector("dialog .tf-two section:nth-child(2)").innerText.includes("08:36")',
    );
    await field('Preferred version', 'B');
    await field(
      'Preference rationale',
      'Preserve duration while separating explanation and application.',
    );
    await click('Create Script change proposal');
    await verify(
      'Preferred variant becomes a draft proposal requiring review',
      '[...document.querySelectorAll("[data-proposal]")].at(-1).innerText.includes("Preferred flow B")&&[...document.querySelectorAll("[data-proposal]")].at(-1).innerText.includes("Draft")',
    );
    await close();
    await select('Teaching project', 'doc');
    await verify(
      'Documentary fixture uses optional-objective clarity mode',
      'document.querySelector(".tf-context").innerText.includes("The Turning Point")&&document.querySelector(".tf-objectives").innerText.includes("No objectives")&&document.querySelector("[aria-label=\\"Teaching mode\\"]").value==="Explanation Clarity"',
    );
    await click('Run Teaching Review');
    await verify(
      'Clarity mode does not raise missing-objective review',
      '!document.querySelector("[data-finding=\\"TF01:flow:\\"]")',
    );
    await close();
    await select('Teaching project', 'vsa');
    await verify(
      'Project switch restores the local VSA draft',
      'document.querySelector(".tf-context").innerText.includes("Understanding Virtual")&&document.querySelector(".tf-metrics").innerText.includes("08:36")',
    );
    await command('Emulation.setDeviceMetricsOverride', {
      width: 960,
      height: 640,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(250);
    await verify(
      'Minimum desktop width uses collapsible panels and inspector drawer',
      'document.documentElement.scrollWidth<=960&&document.querySelectorAll(".tf-primary>.tf-panel").length===2&&document.querySelectorAll(".tf-secondary details:not([open])").length>0',
    );
    await screenshot('vsa-960');
    await evaluate(
      'document.querySelector("[aria-label=\\"Select teaching unit Worked Example\\"]").focus()',
    );
    await ariaClick('Select teaching unit Worked Example');
    await verify(
      'Selecting a stage opens the responsive inspector dialog',
      'document.querySelector("dialog").open&&document.querySelector("dialog").innerText.includes("Worked Example")',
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
    await delay(150);
    await verify(
      'Escape closes the drawer and returns focus to its trigger',
      '!document.querySelector("dialog").open&&document.activeElement.getAttribute("aria-label")==="Select teaching unit Worked Example"',
    );
    await command('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(150);
    await evaluate(
      'document.querySelector("[aria-label=\\"Move Worked Example earlier\\"]").focus()',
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
    await verify(
      'Keyboard reordering updates the same shared sequence',
      'document.querySelectorAll(".tf-journey>li")[1].innerText.includes("Worked Example")',
    );
    await verify(
      'Runtime does not present fake learning percentages',
      '!document.querySelector(".tf-workspace").innerText.match(/Flow Health|Voiceover Quality|Audience Understanding/)',
    );
    await navigate();
    await click('Expert');
    await verify(
      'Audience assumptions recalculate prerequisite coverage',
      'document.querySelectorAll(".tf-metrics>div")[1].innerText.replace(/\\s/g,"").startsWith("16/16")',
    );
    await click('Beginner');
    await click('Inspect');
    await field('Annotation status', 'Reviewed');
    await field('Review rationale', 'The proposed wording states the limits of the analogy.');
    await click('Save local changes');
    await click('Run Teaching Review');
    await verify(
      'Reviewed misconception annotations update the deterministic audit',
      '![...document.querySelectorAll("[data-finding]")].some(e=>e.dataset.finding==="TF08:m1:")',
    );
    await close();
    await evaluate(
      'document.querySelectorAll(".tf-check-card")[1].querySelector("button").click()',
    );
    await delay(150);
    await field(
      'Expected reasoning',
      'Identify missing inputs, narrow the task, and keep human review.',
    );
    await click('Save local changes');
    await verify(
      'Authored expected reasoning satisfies required check coverage',
      'document.querySelectorAll(".tf-metrics>div")[3].innerText.replace(/\\s/g,"").startsWith("1/1")',
    );
    await click('+ Unit');
    await field('Title', 'A practical recap');
    await field('Duration (milliseconds)', '30000');
    await click('Save local changes');
    await verify(
      'Adding a teaching unit updates the sequence and total duration',
      'document.querySelectorAll(".tf-journey>li").length===7&&document.querySelector(".tf-metrics").innerText.includes("09:06")',
    );
    await click('Undo');
    await verify(
      'Undo removes the added local unit and restores valid shared selection',
      'document.querySelectorAll(".tf-journey>li").length===6&&document.querySelectorAll(".tf-journey>li.tf-selected").length===1',
    );
    await click('+ Add');
    await field('Title', 'Evaluate the exception');
    await field('Intended outcome', 'Explain when the original mechanism needs adaptation.');
    await click('Save local changes');
    await verify(
      'New draft objectives join the shared collection',
      'document.querySelectorAll(".tf-objectives article").length===5',
    );
    await ariaClick('Edit objective Evaluate the exception');
    await click('Remove draft');
    await verify(
      'Draft objective removal retains other mappings',
      'document.querySelectorAll(".tf-objectives article").length===4',
    );
    await evaluate(
      '[...document.querySelectorAll("summary")].find(s=>s.textContent.trim()==="Relationships & rationale").click()',
    );
    await click('+ Dependency');
    await field('Prerequisite', 'mechanism');
    await field('Required by', 'goal');
    await field('Relationship rationale', 'Intentional circular fixture for review.');
    await click('Save local changes');
    await click('Run Teaching Review');
    await verify(
      'Dependency editor exposes a blocking cycle for review',
      '[...document.querySelectorAll("[data-finding]")].find(e=>e.dataset.finding==="TF04:dependencies:").innerText.includes("Blocking")',
    );
    await close();
    await click('Undo');
    await click('Run Teaching Review');
    await verify(
      'Undoing the edge repairs the cycle on revalidation',
      '![...document.querySelectorAll("[data-finding]")].some(e=>e.dataset.finding==="TF04:dependencies:")',
    );
    await close();
    await click('cognitive-load-regulator ↗');
    await verify(
      'Skill descriptor exposes real registry metadata and unavailable execution',
      'document.querySelector("dialog").innerText.includes("TF15")&&document.querySelector("dialog").innerText.includes("Unavailable · no runtime integration")&&document.querySelector("dialog").innerText.includes("Mock suggestion")',
    );
    await close();
    await evaluate('document.querySelector(".tf-secondary").scrollIntoView({block:"start"})');
    await screenshot('planning-panels-1440');
  },
);
