import { browserSuite } from './workspace-browser-harness.mjs';
import { fixture } from '../src/lib/blueprint/fixtures.ts';
import { compile, serialize } from '../src/lib/blueprint/compiler.ts';
import { imported, manifest } from '../src/lib/runway/repository.ts';
import { intake } from '../src/lib/runway/contracts.ts';
await browserSuite(
  {
    name: 'readiness',
    version: 'v7',
    route: '/pre-production/production-plan/readiness',
    selector: '.readiness[data-ready="true"]',
    port: 5206,
    debugPort: 9252,
    height: 940,
  },
  async ({
    navigate,
    check,
    click,
    ariaClick,
    input,
    select,
    cssClick,
    evaluate,
    command,
    screenshot,
    delay,
  }) => {
    const contains = (s, t) =>
      evaluate(
        'document.querySelector(' +
          JSON.stringify(s) +
          ')?.innerText.includes(' +
          JSON.stringify(t) +
          ')',
      );
    const verify = (name, expr) => check(name, () => evaluate(expr));
    const close = () => ariaClick('Close Readiness dialog');
    const button = (s, t) =>
      evaluate(
        `(()=>{const e=[...document.querySelectorAll(${JSON.stringify(s + ' button')})].find(e=>e.textContent.trim()===${JSON.stringify(t)});if(!e||e.disabled)throw Error('Unavailable '+${JSON.stringify(t)});e.click()})()`,
      ).then(() => delay(120));
    await navigate();
    await verify(
      'Six target-specific gates and ten editorial requirements',
      "document.querySelectorAll('.rd-gates button').length===6&&document.querySelectorAll('tbody tr').length===10",
    );
    await check('Eligibility awaits explicit authorization', () =>
      contains('.rd-inspector', 'Awaiting authorization'),
    );
    await screenshot('readiness-1440');
    await input('Search readiness', 'SB-042');
    await verify(
      'Search uses source identities',
      "document.querySelectorAll('tbody tr').length===1",
    );
    await input('Search readiness', '');
    await button('.rd-command', 'Blockers');
    await verify(
      'Editing has one blocking archive clearance finding',
      "document.querySelectorAll('tbody tr').length===1&&document.querySelector('tbody').innerText.includes('Archive rights')",
    );
    await button('.rd-command', 'All');
    await select('Sort requirements', 'Requirement');
    await verify(
      'Matrix sorts by requirement title',
      "document.querySelector('tbody .rd-text').textContent==='Accessibility review'",
    );
    await click('Archive rights cleared');
    await check('Requirement inspector identifies the non-waivable asset scope', () =>
      contains('dialog', 'Non-waivable'),
    );
    await button('dialog', 'RCPT-RT-0072 ↗');
    await check('Evidence wallet preserves original result and revision', () =>
      contains('dialog', 'Upstream fixture'),
    );
    await close();
    await select('Gate target', 'MG');
    await check('Navigator switches the evaluation and passport', () =>
      contains('.rd-inspector', 'GO'),
    );
    await select('Gate target', 'EDIT');
    await click('Authorize / Update');
    await verify(
      'Unsafe operations cannot be selected',
      'document.querySelector(\'[aria-label="Incorporate Scene 04 archive"]\').disabled',
    );
    await input('Review rationale', 'Internal editing using cleared assets only.');
    await cssClick('[aria-label="Confirm scope review"]');
    await click('Request authorization');
    await select('Local reviewer', 'jo');
    await cssClick('[aria-label="Confirm local sign-off"]');
    await click('Record local approval');
    await check('Incorrect signer role is rejected', () =>
      contains('dialog [role=alert]', 'permitted local role'),
    );
    await select('Local reviewer', 'mara');
    await click('Record local approval');
    await check('An explicit authorized sign-off issues conditional GO', () =>
      contains('dialog', 'CONDITIONAL GO'),
    );
    await close();
    await click('Inspect handoff preview');
    await verify(
      'Preview excludes restricted archive and release',
      "JSON.parse(document.querySelector('dialog pre').innerText).excluded.includes('Scene 04 archive')&&JSON.parse(document.querySelector('dialog pre').innerText).prohibited.includes('External release')",
    );
    await close();
    await click('Inspect passport →');
    await evaluate(
      'window.savedPassportUrl=URL.createObjectURL;URL.createObjectURL=b=>{window.savedPassportBlob=b;return window.savedPassportUrl(b)};HTMLAnchorElement.prototype.click=function(){window.savedPassportName=this.download}',
    );
    await click('Export passport JSON');
    await verify(
      'Downloaded passport identifies the signed scope, revisions and reviewer',
      "window.savedPassportBlob.text().then(s=>{const p=JSON.parse(s);return p.validity==='Current'&&p.revisions['SB-042']==='R2'&&p.approvers[0].user==='mara'&&p.scope.excluded.includes('Scene 04 archive')&&window.savedPassportName===p.id+'.json'})",
    );
    await close();
    await click('Inspect changes →');
    await click('Observe fixture change');
    await close();
    await check('Cosmetic edits preserve effective approval', () =>
      contains('.rd-inspector', 'CONDITIONAL GO'),
    );
    await click('Inspect changes →');
    await select('Fixture change', 'Revise approved script');
    await click('Observe fixture change');
    await close();
    await check('Material drift disables the previous authorization', () =>
      contains('.rd-inspector', 'STALE'),
    );
    await click('Inspect handoff preview');
    await check('Stale handoff cannot be exported', () =>
      contains('dialog', 'Handoff unavailable'),
    );
    await close();
    await click('Inspect passport →');
    await check('Original signed decision remains inspectable', () => contains('dialog', 'Stale'));
    await close();
    await click('View history →');
    await check('Audit links the stale decision event', () =>
      contains('dialog', 'Authorization became stale'),
    );
    await close();
    await click('Studio Handoff v2.4');
    await select('Policy template', 'Live Action');
    await check('Policy dry run shows the added safety rule', () =>
      contains('dialog', 'Location safety'),
    );
    await click('Undo draft');
    await check('Draft undo leaves active policy intact', () =>
      contains('dialog', 'Draft matches the active policy'),
    );
    await close();
    await click('Re-evaluate');
    await check('Re-evaluation saves the new incomplete result', () =>
      contains('.rd-inspector', 'Incomplete'),
    );
    await input('Search readiness', 'not-in-any-source');
    await check('Unmatched search has a usable empty state', () =>
      contains('tbody', 'No requirements match'),
    );
    await input('Search readiness', '');
    await click('Editorial review');
    await select('Local scenario', 'Approved conditional');
    await click('Open scenario');
    await check('Separate fixture session opens with recorded scope', () =>
      contains('.rd-inspector', 'CONDITIONAL GO'),
    );
    await screenshot('conditional-1440');
    await command('Emulation.setDeviceMetricsOverride', {
      width: 1680,
      height: 1050,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await select('Sort requirements', 'Policy order');
    await delay(150);
    await screenshot('readiness-overview');
    await command('Emulation.setDeviceMetricsOverride', {
      width: 960,
      height: 640,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(160);
    await verify(
      'Compact matrix scroll stays inside the viewport',
      "document.documentElement.scrollWidth<=innerWidth&&getComputedStyle(document.querySelector('.rd-right')).display==='none'",
    );
    await screenshot('readiness-960');
    await evaluate(
      "[...document.querySelectorAll('.rd-context button')].find(b=>b.textContent.trim()==='Inspector').focus()",
    );
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Enter',
      code: 'Enter',
      text: '\r',
      windowsVirtualKeyCode: 13,
    });
    await command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter' });
    await delay(240);
    await verify(
      'Keyboard opens the modal inspector and moves focus inside',
      "!!document.querySelector('dialog:modal')&&document.querySelector('dialog').contains(document.activeElement)",
    );
    await screenshot('inspector-960');
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Escape',
      code: 'Escape',
      windowsVirtualKeyCode: 27,
    });
    await command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape' });
    await delay(160);
    await verify(
      'Escape restores focus to the opener',
      "!document.querySelector('dialog')&&document.activeElement.textContent.trim()==='Inspector'",
    );
    await click('Approved conditional');
    await select('Local scenario', 'Waiver review');
    await click('Open scenario');
    await click('Accessibility review');
    await click('Review scoped waiver');
    await select('Waiver reviewer', 'mara');
    await input('Waiver rationale', 'Allow internal caption review for twelve hours.');
    await cssClick('[aria-label="Confirm waiver"]');
    await click('Record scoped waiver');
    await close();
    await click('Re-evaluate');
    await verify(
      'A scoped waiver retains the outstanding rights blocker',
      "document.querySelector('tbody').innerText.includes('Waived')&&[...document.querySelectorAll('tbody tr')].some(r=>r.innerText.includes('Archive rights')&&r.innerText.includes('Failed'))",
    );
    await click('Studio Handoff v2.4');
    await select('Policy template', 'Live Action');
    await cssClick('[aria-label="Confirm policy revision"]');
    await click('Apply policy revision');
    await select('Historical policy', '2.4');
    await check('Historical policy diff identifies the new location clearance', () =>
      contains('dialog', 'Added · Location safety cleared'),
    );
    await close();
    const bp = compile(fixture(), 'WP-007', true),
      repo = imported([intake(JSON.parse(serialize(bp, 'Runway', 'JSON')))]);
    repo.ctx.resources = {
      revision: 'CAP-LOCAL',
      stale: false,
      rows: [
        {
          id: 'Editorial',
          title: 'Editor',
          calendar: 'Office',
          capacity: 1,
          capabilities: ['Editorial'],
          bookings: [],
        },
      ],
    };
    repo.commit('Inspect capacity', (p) => (p.capacityPin = 'CAP-LOCAL'));
    const b = repo.approve('Local producer', true);
    await click('Import handoff');
    await input('Blueprint manifest', serialize(bp, 'Readiness', 'JSON'));
    await input('Runway manifest', JSON.stringify(manifest(b, 'Readiness')));
    await click('Open package review');
    await verify(
      'Real paired upstream exports open a scoped unsigned gate',
      "document.querySelector('[aria-label=\"Gate target\"]').value==='PACKAGE'&&document.querySelectorAll('tbody tr').length===2",
    );
    await command('Page.navigate', {
      url: 'http://127.0.0.1:5206/pre-production/production-plan/resources',
    });
    for (let n = 0; n < 60; n++) {
      if (
        await evaluate(
          "location.pathname.endsWith('/runway')&&!!document.querySelector('.rw')",
        ).catch(() => false)
      )
        break;
      await delay(120);
    }
    await verify(
      'The previous Resources URL opens Runway',
      "location.pathname.endsWith('/runway')&&!!document.querySelector('.rw')",
    );
  },
);
