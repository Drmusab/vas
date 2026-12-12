import { browserSuite } from './workspace-browser-harness.mjs';
await browserSuite(
  {
    name: 'storyboard',
    version: 'v5',
    route: '/pre-production/storyboard',
    selector: '.sb[data-hydrated="true"]',
    port: 5201,
    debugPort: 9247,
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
    const q = JSON.stringify,
      dialog = 'dialog[open]',
      ins = '.sb-inspector';
    const txt = (selector) => evaluate('document.querySelector(' + q(selector) + ')?.innerText');
    const has = async (s, t) => (await txt(s))?.includes(t);
    const valid = (name, js) => check(name, () => evaluate(js));
    async function act(name, scope = '.sb') {
      await evaluate(
        `(()=>{const e=[...document.querySelectorAll(${q(scope + ' button')})].find(b=>b.getClientRects().length&&b.textContent.replace(/\\s+/g,' ').trim()===${q(name)});if(!e||e.disabled)throw Error('Unavailable: '+${q(name)});e.click()})()`,
      );
      await delay(100);
    }
    const close = () => ariaClick('Close storyboard dialog');
    const pick = (id) => ariaClick('Select frame ' + id);
    const action = (id) => ariaClick('Actions for ' + id);
    const clickFrame = async (id, what) => {
      await action(id);
      await act(what, dialog);
    };
    const verify = (s, t, name) => check(name, () => has(s, t));
    const value = (label) =>
      evaluate('document.querySelector(' + q('[aria-label="' + label + '"]') + ').value');
    const key = async (key, code, n) => {
      await command('Input.dispatchKeyEvent', {
        type: 'keyDown',
        key,
        code,
        windowsVirtualKeyCode: n,
        ...(key === 'Enter' ? { text: '\r' } : {}),
      });
      await command('Input.dispatchKeyEvent', {
        type: 'keyUp',
        key,
        code,
        windowsVirtualKeyCode: n,
      });
      await delay(100);
    };
    await navigate();
    await verify(
      '.sb-session',
      'Restoring the Valley',
      'Storyboard opens through the shell on the documentary',
    );
    await valid(
      'The board renders twelve individually identifiable full-size planning frames',
      "document.querySelectorAll('.sb-card').length===12 && [...document.querySelectorAll('.sb-card .sb-frame svg')].every(e=>e.getBoundingClientRect().width>80)",
    );
    await verify(
      ins,
      'Correlation vs causation',
      'Initial inspector identifies the selected correlation frame',
    );
    await screenshot('documentary-1440');
    await ariaClick('Select sequence Context');
    await verify(ins, 'PN-003', 'Sequence selection synchronizes the frame inspector');
    await input('Search storyboard', 'SB-042');
    await valid(
      'Source search finds only dependent panels',
      "document.querySelectorAll('.sb-card').length===6",
    );
    await select('Visual modality filter', 'Archive');
    await valid(
      'Combined search and modality narrow to the archive frame',
      "document.querySelectorAll('.sb-card').length===1 && !!document.querySelector('#sb-pick-PN-004')",
    );
    await select('Visual modality filter', 'All');
    await input('Search storyboard', '');
    await evaluate(
      `(()=>{const from=document.querySelector('#sb-pick-PN-005'),to=document.querySelector('#sb-pick-PN-003'),dataTransfer=new DataTransfer();from.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer}));to.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer}));from.dispatchEvent(new DragEvent('dragend',{bubbles:true}));})()`,
    );
    await delay(130);
    await valid(
      'Drag moves frame five before frame three across sequences',
      "document.querySelectorAll('.sb-card-pick')[2].id==='sb-pick-PN-005'",
    );
    await ariaClick('Undo storyboard change');
    await valid(
      'Undo restores order and frame identities',
      "document.querySelectorAll('.sb-card-pick')[4].id==='sb-pick-PN-005'",
    );
    await ariaClick('Redo storyboard change');
    await ariaClick('Undo storyboard change');
    await evaluate(
      "document.querySelector('#sb-pick-PN-008').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',altKey:true,bubbles:true,cancelable:true}))",
    );
    await valid(
      'Keyboard reordering preserves frame identity',
      "document.querySelectorAll('.sb-card-pick')[6].id==='sb-pick-PN-008'",
    );
    await ariaClick('Undo storyboard change');
    await clickFrame('PN-007', 'Edit frame');
    await input('Frame title', 'Association diagram');
    await input('Planned seconds', '20');
    await act('Save frame', dialog);
    await check(
      'Editing approved content updates timing and reopens editorial review',
      async () =>
        (await has(ins, 'Association diagram')) &&
        (await has(ins, '0:20')) &&
        (await has(ins, 'Needs review')),
    );
    await act('Director', '.sb-view-tabs');
    await verify('.sb-hero', 'Association diagram', 'Director view preserves the selected frame');
    await act('Plan composition');
    await select('Composition guide', 'Thirds');
    await select('Sketch tool', 'Label');
    await input('Sketch label', 'Possible association');
    await act('Place mark', dialog);
    await act('Undo sketch', dialog);
    await verify(dialog, '0 marks', 'Local sketch undo removes the mark');
    await act('Redo sketch', dialog);
    await act('Save composition', dialog);
    await valid(
      'Composition drawing and guide appear on the director frame',
      "!!document.querySelector('.sb-hero .sb-overlay') && document.querySelector('.sb-hero .sb-overlay').textContent.includes('Possible association')",
    );
    await act('Animatic', '.sb-view-tabs');
    await input('Planned time', '9580');
    await select('Playback speed', '2');
    await ariaClick('Play animatic');
    await delay(550);
    await ariaClick('Pause animatic');
    await verify('.sb-hero', 'PN-002', 'Timed animatic advances across the first frame boundary');
    const paused = await value('Planned time');
    await delay(250);
    await check(
      'Pause holds the planned playhead',
      async () => (await value('Planned time')) === paused,
    );
    const markerFrames = [];
    for (const time of [0, 10000, 20000, 36000, 52000, 66000]) {
      await input('Planned time', String(time));
      markerFrames.push(await txt('.sb-hero small'));
    }
    await check('Six consecutive planned markers resolve to the six expected frames', async () =>
      markerFrames.every((label, i) => label.startsWith('PN-00' + (i + 1))),
    );
    await input('Planned time', '40000');
    await verify('.sb-hero', 'PN-004', 'Scrubbing selects the frame at planned time');
    await input('Planned time', '80250');
    await valid(
      'Seeking into a dissolve composites neighboring frames at the planned time',
      "document.querySelectorAll('.sb-hero .sb-frame').length===2 && +getComputedStyle(document.querySelector('.sb-preview-layer')).opacity>0 && +getComputedStyle(document.querySelector('.sb-preview-layer')).opacity<1",
    );
    await ariaClick('Play animatic');
    await act('Board', '.sb-view-tabs');
    const stopped = await value('Planned time');
    await delay(300);
    await check(
      'Leaving animatic cancels playback',
      async () => (await value('Planned time')) === stopped,
    );
    await pick('PN-004');
    await cssClick('.sb-inspector .sb-passport');
    await select('Representation', 'Reconstruction');
    await input('Disclosure', 'Reconstruction of the river crossing.');
    await act('Save passport', dialog);
    await check(
      'Changing representation retains a separate rights review',
      async () => (await has(ins, 'Reconstruction')) && (await has(ins, 'rights needs review')),
    );
    await pick('PN-007');
    await act('Branch visual', '.sb-tools');
    await input('Alternative name', 'Minimal text');
    await select('Alternative modality', 'Typography');
    await select('Alternative reference', 'REF-type');
    await input('Alternative seconds', '8');
    await act('Create alternative', dialog);
    await input('Alternative reason', 'Reduce the number of competing visual elements.');
    await act('Prefer B', dialog);
    await verify(
      dialog,
      'Minimal text · Preferred',
      'An alternative can be preferred before adoption',
    );
    await act('Approve B', dialog);
    await verify(
      dialog,
      'Minimal text · Approved',
      'Approving an alternative records a decision before adoption',
    );
    await act('Adopt B on board', dialog);
    await close();
    await check(
      'Adoption updates the frame and resets inherited provenance',
      async () =>
        (await has(ins, 'Typography')) &&
        (await has(ins, '0:08')) &&
        (await has(ins, 'Undeclared')),
    );
    await act('Continuity', '.sb-desk-actions');
    await input('Continuity reason', 'The camera deliberately crosses to the reverse angle.');
    await act('Intentional', dialog);
    await verify(
      dialog,
      'Intentional · The camera',
      'Continuity exceptions record the editorial rationale',
    );
    await close();
    await act('Script ripple', '.sb-desk-actions');
    await select('Ripple source', 'SB-042');
    await select('Fixture change', 'Claim changed');
    await act('Simulate source revision', dialog);
    await verify(
      dialog,
      'Claim / truth review',
      'Ripple identifies the impacted claim relationships',
    );
    await input('Ripple reason', 'Reviewed the revised qualification on this frame.');
    await act('Acknowledge PN-007', dialog);
    await check(
      'Selective acknowledgement leaves neighboring frames stale',
      async () =>
        (await has(dialog, 'PN-007 · Association diagram · Current')) &&
        (await has(dialog, 'PN-006 · Two rising lines · Stale')),
    );
    await close();
    await act('Visual coverage', '.sb-desk-actions');
    await verify(
      dialog,
      'Intentionally visual-free',
      'Coverage recognizes a voiceover-only script segment',
    );
    await close();
    await pick('PN-001');
    await cssClick('input[aria-label="Mark PN-001"]');
    await cssClick('input[aria-label="Mark PN-002"]');
    await act('Export handoff', '.sb-tools');
    await act('Select approved frames', dialog);
    await act('Build handoff preview', dialog);
    const shots = JSON.parse(await txt('dialog pre'));
    await check(
      'Shot List previews approved frames with scene, shot and source revisions',
      async () =>
        shots.destination === 'Shot List' &&
        shots.rows.length > 0 &&
        !shots.panelIds.includes('PN-004') &&
        shots.rows.every(
          (r) => r.sceneIds.length && r.shotGroup && r.anchors.every((a) => a.source.revision),
        ),
    );
    await cssClick('dialog input[value="PN-004"]');
    await act('Build handoff preview', dialog);
    const pendingShotList = JSON.parse(await txt('dialog pre'));
    await check(
      'Including an unresolved archive frame exposes its rights and source warnings',
      async () =>
        pendingShotList.warnings.some(
          (w) => w.panel === 'PN-004' && w.message.includes('Rights'),
        ) &&
        pendingShotList.warnings.some((w) => w.panel === 'PN-004' && w.message.includes('Stale')),
    );
    await close();
    await act('Export handoff', '.sb-tools');
    await select('Handoff destination', 'Studio');
    await act('Build handoff preview', dialog);
    const manifest = JSON.parse(await txt('dialog pre'));
    await check(
      'Studio preview includes ordered frames, exact anchors and voiceover alignment',
      async () =>
        manifest.panelIds.join(',') === 'PN-001,PN-002' &&
        !!manifest.rows[0].anchors[0].source.revision &&
        manifest.rows[0].voiceover.length === 1,
    );
    await select('Manifest format', 'Markdown');
    await verify('dialog pre', '## PN-001', 'Markdown export reflects the prepared package');
    await evaluate(
      'const real=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{window.__sbBlob=b.text();return real(b)};HTMLAnchorElement.prototype.click=function(){window.__sbFile=this.download}',
    );
    await act('Download manifest', dialog);
    await check(
      'Download uses the displayed manifest and file type',
      async () =>
        (await evaluate('window.__sbBlob')).includes('PN-002') &&
        (await evaluate('window.__sbFile')).endsWith('.md'),
    );
    await close();
    await act('Planning assistants', '.sb-desk-actions');
    await act('Preview suggestion', dialog);
    await verify(
      dialog,
      'Mark a foreground',
      'Registry adapter produces an inspectable local suggestion',
    );
    await act('Apply to working frame', dialog);
    await verify(ins, 'foreground', 'Accepting the sample changes only the chosen frame brief');
    await act('Revisions', '.sb-desk-actions');
    await input('Snapshot name', 'Director checkpoint');
    await act('Capture snapshot', dialog);
    await verify(dialog, 'Director checkpoint', 'Snapshot captures a named working revision');
    await close();
    await clickFrame('PN-001', 'Edit frame');
    await input('Frame title', 'Replacement opening');
    await act('Save frame', dialog);
    await act('Revisions', '.sb-desk-actions');
    await verify(dialog, 'PN-001 updated', 'Snapshot summary identifies changed frame IDs');
    await act('Restore as new draft', dialog);
    await verify(
      ins,
      'Observed change',
      'Restore opens the captured content as a new working draft',
    );
    await select('Storyboard project', 'blank');
    await ariaClick('Add sequence');
    await input('Sequence title', 'Interview setup');
    await act('Create sequence', dialog);
    await act('Frame', '.sb-tools');
    await input('Frame title', 'Two-shot');
    await act('Create frame', dialog);
    await input('Visual intent', 'Introduce both speakers.');
    await act('Save frame', dialog);
    await verify(
      ins,
      'Two-shot',
      'Empty plan supports creating a sequence and writing its first frame',
    );
    const newId = await evaluate("document.querySelector('.sb-card-pick').id.slice(8)");
    await action(newId);
    await act('Duplicate frame', dialog);
    await valid(
      'Duplicating a frame creates an independent identity',
      "new Set([...document.querySelectorAll('.sb-card-pick')].map(e=>e.id)).size===2",
    );
    await clickFrame(newId, 'Visual references');
    await evaluate(
      "const f=document.querySelector('dialog input[type=file]'),dt=new DataTransfer();dt.items.add(new File([Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='),c=>c.charCodeAt(0))],'reference.png',{type:'image/png'}));f.files=dt.files;f.dispatchEvent(new Event('change',{bubbles:true}))",
    );
    await delay(150);
    await act('Use reference on frame', dialog);
    await valid(
      'Imported reference appears on the chosen frame from a local object URL',
      "document.querySelector('.sb-card.selected img')?.src.startsWith('blob:')",
    );
    await clickFrame(newId, 'Panel review');
    await select('Panel decision', 'Approved');
    await input('Review reason', 'The two-shot establishes both speakers.');
    await act('Record decision', dialog);
    await verify(
      '.sb-card.selected .sb-card-foot',
      'Approved',
      'Human approval is recorded on the reviewed frame',
    );
    const copyId = await evaluate("document.querySelectorAll('.sb-card-pick')[1].id.slice(8)");
    await clickFrame(copyId, 'Remove frame…');
    await act('Confirm removal', dialog);
    await valid(
      'Removing a duplicate leaves its original intact',
      "document.querySelectorAll('.sb-card').length===1 && document.querySelector('.sb-card-foot').textContent.includes('Approved')",
    );
    await act('Revisions', '.sb-desk-actions');
    await input('Snapshot name', 'Approved layout');
    await act('Approve board snapshot', dialog);
    await verify(
      dialog,
      'Approved snapshot ·',
      'The approved board captures a named immutable revision',
    );
    await close();
    await select('Storyboard project', 'tutorial');
    await valid(
      'Long bilingual tutorial supports a scrollable 48-frame grid',
      "document.querySelectorAll('.sb-card').length===48 && document.querySelector('.sb-board').scrollHeight>document.querySelector('.sb-board').clientHeight",
    );
    await select('Storyboard project', 'valley');
    await valid(
      'Review controls fit inside every full-height frame card',
      "[...document.querySelectorAll('.sb-card')].every(c=>c.querySelector('.sb-card-foot').getBoundingClientRect().bottom<=c.getBoundingClientRect().bottom+1)",
    );
    await command('Emulation.setDeviceMetricsOverride', {
      width: 960,
      height: 640,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(160);
    await evaluate(
      "window.scrollTo(0,0);document.querySelector('.sb-page-head').scrollIntoView({block:'start'})",
    );
    await valid(
      'Compact workspace avoids page overflow and collapses its scene navigator',
      "document.documentElement.scrollWidth<=innerWidth && getComputedStyle(document.querySelector('.sb-nav')).display==='none'",
    );
    await screenshot('board-960');
    await evaluate(
      "const opener=[...document.querySelectorAll('.sb-session button')].find(b=>b.innerText.trim()==='Inspector');opener.focus()",
    );
    await key('Enter', 'Enter', 13);
    await valid(
      'Compact inspector is a keyboard-accessible modal',
      "document.querySelector('dialog').matches(':modal') && !!document.querySelector('dialog .sb-inspect-title')",
    );
    await screenshot('inspector-960');
    await key('Escape', 'Escape', 27);
    await valid(
      'Closing the drawer restores keyboard focus',
      "!document.querySelector('dialog') && document.activeElement.innerText.trim()==='Inspector'",
    );
  },
);
