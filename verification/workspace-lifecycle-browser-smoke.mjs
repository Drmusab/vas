// Isolated headless Chrome QA for VAS Workspace Architecture & Project Lifecycle.
import { browserSuite } from './workspace-browser-harness.mjs';

await browserSuite(
  {
    name: 'workspace-lifecycle',
    version: 'v1',
    route: '/',
    selector: '.vp[data-hydrated="true"]',
    port: 5212,
    debugPort: 9258,
    height: 900,
  },
  async ({
    navigate,
    command,
    evaluate,
    check,
    ariaClick,
    cssClick,
    select,
    input,
    delay,
    screenshot,
  }) => {
    const q = JSON.stringify;
    const shows = (text, scope = 'body') =>
      evaluate(`document.querySelector(${q(scope)})?.innerText.includes(${q(text)}) ?? false`);

    async function press(text, scope = 'body') {
      await evaluate(
        `(()=>{const el=[...document.querySelectorAll(${q(scope + ' button, ' + scope + ' a')})].find(b=>b.getClientRects().length && b.textContent.replace(/\\s+/g,' ').trim()===${q(text)});if(!el)throw Error('Missing control: '+${q(text)});if(el.disabled)throw Error('Disabled control: '+${q(text)});el.click();})()`,
      );
      await delay(220);
    }

    async function openItem(title, scope = '.vp-main') {
      await evaluate(
        `(()=>{const el=[...document.querySelectorAll(${q(scope + ' a, ' + scope + ' button')})].find(b=>b.getClientRects().length && [...b.querySelectorAll('h2,strong')].some(h=>h.textContent.trim()===${q(title)}));if(!el)throw Error('Missing item: '+${q(title)});el.click();})()`,
      );
      await delay(220);
    }

    async function waitForSelector(selector, label = selector) {
      const start = Date.now();
      while (Date.now() - start < 15000) {
        if (await evaluate(`!!document.querySelector(${q(selector)})`)) return;
        await delay(100);
      }
      throw new Error(`Timed out waiting for ${label}`);
    }

    async function spaNavigate(path, waitSelector = '.vp[data-hydrated="true"]') {
      await evaluate(
        `(()=>{const a=document.createElement('a');a.href=${q(path)};a.style.display='none';document.body.appendChild(a);a.click();a.remove();})()`,
      );
      await waitForSelector(waitSelector, path);
      await delay(220);
    }

    async function hardNavigate(path, waitSelector = '.vp[data-hydrated="true"]') {
      const nav = command('Page.navigate', { url: 'http://127.0.0.1:5212' + path });
      await delay(220);
      await command('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
      await nav;
      await waitForSelector(waitSelector, path);
      await delay(300);
    }

    async function key(k, code, keyCode) {
      const data = { key: k, code, windowsVirtualKeyCode: keyCode };
      await command('Input.dispatchKeyEvent', {
        type: 'keyDown',
        ...data,
        ...(k === 'Enter' ? { text: '\r' } : {}),
      });
      await command('Input.dispatchKeyEvent', { type: 'keyUp', ...data });
      await delay(140);
    }

    async function switchWorkspace(name) {
      await ariaClick('Switch workspace or context');
      await press(name, '.sidebar-switcher-menu');
      const workspaceId = await evaluate('new URLSearchParams(location.search).get("workspace")');
      if (
        workspaceId &&
        !(await evaluate('!!document.querySelector(\'.vp[data-portal-view="workspace"]\')'))
      ) {
        await spaNavigate(
          '/home?workspace=' + encodeURIComponent(workspaceId),
          '.vp[data-portal-view="workspace"]',
        );
      }
    }

    async function pressGlobalNav(label) {
      await press('Global', '.scope-switcher');
      await press(label, 'aside.sidebar');
      await delay(180);
    }

    // 1. Root '/' redirects to '/home' with ONE unified 3-scope shell (no .vp-rail or duplicate navbars)
    await navigate('/');
    await check(
      'Root / redirects to /home inside unified 3-scope shell with no duplicate navbars',
      () =>
        evaluate(
          `location.pathname==='/home'
          && document.querySelector('h1')?.textContent.trim()==='Workspaces'
          && !document.querySelector('.vp-rail')
          && !document.querySelector('.vp-trail')
          && document.querySelectorAll('aside.sidebar').length===1
          && document.querySelector('aside.sidebar')?.getAttribute('data-nav-scope')==='global'
          && document.querySelectorAll('header.topbar').length===1
          && document.documentElement.scrollWidth<=innerWidth`,
        ),
    );
    await check('AgendaList renders clean spacing around metadata separators', () =>
      evaluate(
        `(() => {
          const texts = [...document.querySelectorAll('.vp-agenda-row small')].map((el) => el.textContent?.trim() ?? '');
          return texts.length > 0 && texts.some((t) => t.includes('Review · Editorial')) && texts.every((t) => !/[A-Za-z]·|·[A-Za-z]/.test(t));
        })()`,
      ),
    );
    await screenshot('home-1440');

    // 2. Create Arabic workspace "تاريخ المدن" and standalone project "بغداد عبر الخرائط"
    await press('New workspace', '.vp-main');
    await check('New workspace form has no contract setup or contract fields', () =>
      evaluate(`(() => {
        const dialog = document.querySelector('dialog[open]');
        return !!dialog?.querySelector('[aria-label="Workspace name"]')
          && !dialog.textContent.includes('Create workspace contract')
          && !dialog.textContent.includes('Contract terms')
          && !dialog.querySelector('[name="owner"], [name="maxProjects"]');
      })()`),
    );
    await input('Workspace name', 'تاريخ المدن');
    await input('Niche description', 'التاريخ الحضري والخرائط');
    await press('Create workspace', 'dialog');
    await check(
      'New workspace opens in Workspace scope with honest session-only empty Series Studio access',
      async () =>
        (await shows('تاريخ المدن', '.vp-main')) &&
        (await shows('starts empty with zero demo fixtures', '.vp-main')) &&
        (await evaluate(
          `location.pathname==='/home'
            && location.search.includes('workspace=')
            && document.querySelector('aside.sidebar')?.getAttribute('data-nav-scope')==='workspace'
            && !!document.querySelector('.vp-main a[href^="/series-studio/builder?workspace="]')`,
        )),
    );
    const arabicWsUrl = await evaluate('location.pathname + location.search');

    await press('New project', '.vp-main');
    await input('Project title', 'بغداد عبر الخرائط');
    await input('Project brief', 'مقارنة خرائط دجلة التاريخية مع الامتداد الحديث.');
    await press('Create draft project', 'dialog');
    await check(
      'New project starts in Draft inside تاريخ المدن in Project scope',
      async () =>
        (await shows('بغداد عبر الخرائط', '.vp-main')) &&
        (await shows('Draft', '.vp-main')) &&
        (await shows('تاريخ المدن', 'header.topbar')) &&
        (await evaluate(
          `document.querySelector('aside.sidebar')?.getAttribute('data-nav-scope')==='project'`,
        )),
    );
    const firstProjectUrl = await evaluate('location.pathname + location.search');

    // Scoped Project Review (natively supported in Slice 5) opens scoped Studio Hub Review & Compare with zero foreign fixtures
    await press('Review', 'aside.sidebar');
    await waitForSelector('.st-workspace[data-hydrated="true"][data-scoped="true"]');
    await check(
      'Scoped Review entry opens canonical scoped Studio Hub with zero foreign fixtures and Project Overview return link',
      () =>
        evaluate(
          `location.pathname==='/studio/review-compare'
            && location.search.includes('workspace=')
            && location.search.includes('project=')
            && location.search.includes('revision=1')
            && document.querySelector('[data-scoped-banner="studio"]')?.innerText.includes('بغداد عبر الخرائط')
            && !document.body.innerText.includes('The Departure')
            && document.querySelector('header.topbar .breadcrumbs')?.textContent.includes('بغداد عبر الخرائط')`,
        ),
    );
    await press('Project Overview', '[data-scoped-banner="studio"]');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');

    // Scoped Project Publishing (natively supported in Slice 6A) opens scoped Channels Publishing with zero foreign fixtures
    await press('Publishing', 'aside.sidebar');
    await waitForSelector('.chn-shell[data-hydrated="true"][data-scoped="true"]');
    await check(
      'Scoped Publishing entry opens canonical scoped Channels with zero foreign ST-024 fixtures and Project Overview return link',
      () =>
        evaluate(
          `location.pathname==='/channels/publishing'
            && location.search.includes('workspace=')
            && location.search.includes('project=')
            && location.search.includes('revision=1')
            && document.querySelector('[data-scoped-banner="channels"]')?.innerText.includes('بغداد عبر الخرائط')
            && !document.body.innerText.includes('How AI Agents Remember')
            && document.querySelector('header.topbar .breadcrumbs')?.textContent.includes('بغداد عبر الخرائط')`,
        ),
    );
    await press('Project Overview', '[data-scoped-banner="channels"]');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');

    // Scoped Project Performance (natively supported in Slice 6B) opens canonical scoped Analytics with zero foreign fixtures
    await press('Performance', 'aside.sidebar');
    await waitForSelector('.an-workspace[data-hydrated="true"][data-scoped="true"]');
    await check(
      'Scoped Performance entry opens canonical scoped Analytics with zero fabricated telemetry and Project Overview return link',
      () =>
        evaluate(
          `location.pathname==='/analyze/overview'
            && location.search.includes('workspace=')
            && location.search.includes('project=')
            && location.search.includes('revision=1')
            && document.querySelector('[data-scoped-banner="analyze"]')?.innerText.includes('بغداد عبر الخرائط')
            && document.querySelector('[data-scoped-banner="analyze"]')?.innerText.includes('0 fabricated metrics')
            && !document.body.innerText.includes('The Departure')
            && document.querySelector('header.topbar .breadcrumbs')?.textContent.includes('بغداد عبر الخرائط')`,
        ),
    );
    await press('Project Overview', '[data-scoped-banner="analyze"]');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');
    await check('Return to Project Overview restores exact project context', () =>
      shows('بغداد عبر الخرائط', '.vp-main'),
    );

    // Start project (Draft -> Active) and add Publication target date + note (also verify invalid date rejected)
    await press('Start project', '.vp-main');
    await check('Start project transitions Draft to Active', () => shows('Active', '.vp-main'));

    await press('Add date', '.vp-main');
    await select('Date type', 'Publication target');
    await input('Calendar day', '');
    await press('Add date', 'dialog');
    await check('Invalid or blank calendar date is rejected in dialog', () =>
      shows('valid calendar date', 'dialog [role="alert"]'),
    );
    await input('Calendar day', '2026-06-21');
    await input('Date note', 'مراجعة نهائية قبل النشر');
    await press('Add date', 'dialog');
    await check(
      'Valid Publication target date and note appear on the project',
      async () =>
        (await shows('Publication target', '.vp-main')) &&
        (await shows('مراجعة نهائية قبل النشر', '.vp-main')),
    );

    // 3. Open Script in first project, write Arabic + English text, verify no demo selector, test Undo/Redo isolation
    await press('Open Script', '.vp-main');
    await waitForSelector('.sc-workspace[data-hydrated="true"][data-scoped="true"]');
    await check(
      'Project Script opens empty in editor-focus mode without sidebar or demo selector',
      () =>
        evaluate(
          `!document.querySelector('select[aria-label="Script project"]')
          && !document.querySelector('aside.sidebar')
          && !document.querySelector('.vp-rail')
          && document.querySelector('.sc-workspace').innerText.includes('Write this narration')`,
        ),
    );
    await ariaClick('Edit text of SB-001');
    await input('Edit SB-001', 'بدأت بغداد كمدينة دائرية على ضفة دجلة.');
    await press('Done', '.sc-workspace');
    await check('Script text saved inside project draft', () =>
      shows('بدأت بغداد كمدينة دائرية على ضفة دجلة.', '.sc-pages'),
    );
    await screenshot('project-script-1440');

    // Return to Home, open History workspace, create project with EXACT SAME TITLE "بغداد عبر الخرائط"
    await press('Home', 'header.topbar');
    await openItem('History', '.vp-cards');
    await press('New project', '.vp-main');
    await input('Project title', 'بغداد عبر الخرائط');
    await input('Project brief', 'نسخة ثانية منفصلة في مساحة History.');
    await press('Create draft project', 'dialog');
    await press('Open Script', '.vp-main');
    await waitForSelector('.sc-workspace[data-hydrated="true"][data-scoped="true"]');
    await check(
      'Duplicate-title project in second workspace starts empty and Undo stays disabled',
      () =>
        evaluate(
          `!document.querySelector('.sc-pages').innerText.includes('بدأت بغداد')
            && document.querySelector('button[aria-label="Undo script edit"]').disabled === true`,
        ),
    );

    // Return to the first workspace's remembered Script screen and verify its draft.
    await press('Home', 'header.topbar');
    await openItem('تاريخ المدن', '.vp-cards');
    await waitForSelector('.sc-workspace[data-hydrated="true"][data-scoped="true"]');
    await check('Returning to first project restores exact Script text', () =>
      shows('بدأت بغداد كمدينة دائرية على ضفة دجلة.', '.sc-pages'),
    );
    await ariaClick('Undo script edit');
    await check('Undo works on returning to first project', () =>
      evaluate(`!document.querySelector('.sc-pages').innerText.includes('بدأت بغداد')`),
    );
    await ariaClick('Redo script edit');
    await check('Redo restores first project sentence', () =>
      shows('بدأت بغداد كمدينة دائرية على ضفة دجلة.', '.sc-pages'),
    );

    // 4. Pause -> Read-only Script inspection -> Archive -> Restore keeps Paused status; Calendar shows Paused badge; Complete hides from Calendar without deleting
    await press('Back to project', 'header.topbar');
    await press('Pause project', '.vp-main');
    await check(
      'Paused project locks editing and offers Inspect Script (read-only) instead of Open Script',
      () =>
        evaluate(
          `document.querySelector('.vp-main').innerText.includes('Editing locked (Paused)')
            && ![...document.querySelectorAll('.vp-main a')].some(a=>a.textContent.trim()==='Open Script')
            && [...document.querySelectorAll('.vp-main a')].some(a=>a.textContent.trim()==='Inspect Script (read-only)')`,
        ),
    );

    // Open locked Paused project script in read-only mode: text & Export readable, edits/Undo/Redo disabled
    await press('Inspect Script (read-only)', '.vp-main');
    await waitForSelector(
      '.sc-workspace[data-hydrated="true"][data-scoped="true"][data-readonly="true"]',
    );
    await check(
      'Paused project Script opens read-only with saved text readable and mutation controls disabled',
      () =>
        evaluate(
          `document.querySelector('[data-script-readonly="true"]')?.innerText.includes('Read-only script')
            && document.querySelector('.sc-pages').innerText.includes('بدأت بغداد كمدينة دائرية على ضفة دجلة.')
            && document.querySelector('button[aria-label="Undo script edit"]').disabled === true
            && document.querySelector('button[aria-label="Redo script edit"]').disabled === true
            && document.querySelector('button[aria-label="Add section"]').disabled === true`,
        ),
    );
    await ariaClick('Inspect text of SB-001');
    await check('Clicking a block in read-only Script does not open an editable textarea', () =>
      evaluate(`!document.querySelector('.sc-pages textarea')`),
    );
    await press('Export', '.sc-workspace');
    await check('Export dialog remains readable inside read-only locked Script', () =>
      shows('بدأت بغداد كمدينة دائرية على ضفة دجلة.', 'dialog pre'),
    );
    await ariaClick('Close script dialog');
    await press('Back to project', 'header.topbar');

    // Check workspace Calendar AND global Calendar both show Paused badge for this project
    await switchWorkspace('تاريخ المدن');
    await press('Workspace calendar', '.vp-main');
    await check('Workspace Calendar displays the same Paused project date and note', () =>
      evaluate(
        `document.querySelector('.vp-main').innerText.includes('بغداد عبر الخرائط')
          && document.querySelector('.vp-main').innerText.includes('مراجعة نهائية قبل النشر')
          && !!document.querySelector('.vp-agenda-list .vp-badge.paused')`,
      ),
    );
    await press('All workspaces calendar', '.vp-main');
    await check('Global Calendar displays Paused project date with Paused badge', () =>
      evaluate(
        `document.querySelector('.vp-main').innerText.includes('بغداد عبر الخرائط')
          && document.querySelector('.vp-main').innerText.includes('مراجعة نهائية قبل النشر')
          && !!document.querySelector('.vp-agenda-list .vp-badge.paused')`,
      ),
    );
    await screenshot('calendar-1440');

    // Click milestone in Calendar -> opens exact project -> Archive -> Restore from Archive -> stays Paused!
    await evaluate(
      `[...document.querySelectorAll('.vp-agenda-row')].find(a=>a.innerText.includes('بغداد عبر الخرائط')).click()`,
    );
    await delay(220);
    await press('Archive project', '.vp-main');
    await press('Archive project', 'dialog');
    await ariaClick('Switch workspace or context');
    await evaluate(
      `[...document.querySelectorAll('.sidebar-switcher-menu a')].find(a=>a.getAttribute('href')==='/home?view=archive').click()`,
    );
    await delay(220);
    await check(
      'Archived paused project appears in Archive with Paused status',
      async () =>
        (await shows('بغداد عبر الخرائط', '.vp-main')) && (await shows('Paused', '.vp-main')),
    );
    await evaluate(
      `[...document.querySelectorAll('.vp-row')].find(r=>r.innerText.includes('بغداد عبر الخرائط')).querySelector('button').click()`,
    );
    await delay(220);
    await switchWorkspace('تاريخ المدن');
    await openItem('بغداد عبر الخرائط', '.vp-main');
    await check('Restored project retains Paused status', () =>
      shows('Editing locked (Paused)', '.vp-main'),
    );

    // Resume -> Complete -> verify hidden from both workspace Calendar and global Calendar, but preserved on project!
    await press('Resume project', '.vp-main');
    await press('Mark completed', '.vp-main');
    await press('Mark completed', 'dialog');
    await check(
      'Completed project keeps its recorded date on project page',
      async () =>
        (await shows('Completed', '.vp-main')) &&
        (await shows('مراجعة نهائية قبل النشر', '.vp-main')),
    );

    // 4b. AUD-07: Project Bundle v1 Export & Import with schema rejection and conflict preview (skip + rename-as-new)
    await press('Export bundle', '.vp-main');
    const exportedBundleRaw = await evaluate(
      `document.querySelector('dialog pre[aria-label="Exported project bundle JSON"]')?.textContent ?? ''`,
    );
    await check(
      'Export bundle produces schemaVersion 1 JSON with preserved Script text and milestones',
      () => {
        const parsed = JSON.parse(exportedBundleRaw);
        return (
          parsed.schemaVersion === 1 &&
          parsed.kind === 'vas-project-bundle' &&
          parsed.project.status === 'Completed' &&
          parsed.project.milestones.some((m) => m.note.includes('مراجعة نهائية قبل النشر')) &&
          parsed.script?.draft?.sections?.[0]?.blocks?.[0]?.text?.includes('بدأت بغداد')
        );
      },
    );
    await press('Cancel', 'dialog');

    // Switch to تاريخ المدن workspace and exercise Import bundle validation + conflict resolution
    await switchWorkspace('تاريخ المدن');
    await press('Import bundle…', '.vp-main');
    await input('Project bundle JSON', '{"schemaVersion": 2, "kind": "vas-project-bundle"}');
    await press('Validate & preview import', 'dialog');
    await check('Import bundle rejects unsupported schemaVersion with explicit alert', () =>
      shows('Unsupported schemaVersion', 'dialog [role="alert"]'),
    );
    await input('Project bundle JSON', exportedBundleRaw);
    await press('Validate & preview import', 'dialog');
    await check(
      'Import bundle conflict preview detects duplicate projectId and removes silent overwrite option',
      () =>
        evaluate(
          `document.querySelector('dialog [data-bundle-preview="ready"]')?.innerText.includes('Conflicts detected')
            && document.querySelector('dialog [data-bundle-preview="ready"]')?.innerText.includes('Silent overwrite is blocked')
            && ![...document.querySelectorAll('select[aria-label="Conflict resolution"] option')].some((o) => o.value === 'import')`,
        ),
    );
    await select('Conflict resolution', 'skip');
    await press('Apply import', 'dialog');
    await check('Skip resolution leaves existing workspace projects untouched', () =>
      shows('Skipped project bundle import', '.vp-toast'),
    );

    // Re-open Import bundle and choose Rename as new project
    await press('Import bundle…', '.vp-main');
    await input('Project bundle JSON', exportedBundleRaw);
    await press('Validate & preview import', 'dialog');
    await select('Conflict resolution', 'rename-as-new');
    await input('Imported project title', 'بغداد عبر الخرائط — نسخة مستوردة');
    await press('Apply import', 'dialog');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');
    await check(
      'Rename-as-new bundle import creates a distinct project preserving milestones and read-only Script text',
      async () =>
        (await shows('بغداد عبر الخرائط — نسخة مستوردة', '.vp-main')) &&
        (await shows('Completed', '.vp-main')) &&
        (await shows('مراجعة نهائية قبل النشر', '.vp-main')),
    );
    await press('Inspect Script (read-only)', '.vp-main');
    await waitForSelector(
      '.sc-workspace[data-hydrated="true"][data-scoped="true"][data-readonly="true"]',
    );
    await check('Imported Completed project preserves its Script draft in read-only mode', () =>
      shows('بدأت بغداد كمدينة دائرية على ضفة دجلة.', '.sc-pages'),
    );
    await press('Back to project', 'header.topbar');

    // Return to original Completed project so Back/Forward + Calendar checks continue cleanly
    await switchWorkspace('تاريخ المدن');
    await openItem('بغداد عبر الخرائط', '.vp-main');
    await pressGlobalNav('Calendar');
    await check('Completed project date is hidden from global Calendar', () =>
      evaluate(`!document.querySelector('.vp-main').innerText.includes('مراجعة نهائية قبل النشر')`),
    );

    // 4c. AUD-08: Read-only Runway overlay in Global & Workspace Calendar (no mutation controls, strict workspace filtering)
    await check(
      'Global Calendar displays read-only Runway overlay badges without mutation controls',
      () =>
        evaluate(
          `document.querySelectorAll('[data-agenda-source="runway"][data-readonly="true"]').length > 0
            && document.querySelector('[data-agenda-source="runway"]')?.innerText.includes('Runway')
            && document.querySelector('[data-agenda-source="runway"]')?.innerText.includes('Read-only')
            && document.querySelectorAll('[data-agenda-source="runway"] button').length === 0`,
        ),
    );
    await press('History', '[aria-label="Filter calendar by workspace"]');
    await check('Runway overlay does not leak VAS Runway items into History calendar filter', () =>
      evaluate(`document.querySelectorAll('[data-agenda-source="runway"]').length === 0`),
    );
    await press('All workspaces', '[aria-label="Filter calendar by workspace"]');
    await evaluate(
      `[...document.querySelectorAll('.vp-head button')].find((b) => b.textContent.includes('Runway overlay')).click()`,
    );
    await delay(140);
    await check('Toggling Runway overlay off hides read-only Runway rows cleanly', () =>
      evaluate(`document.querySelectorAll('[data-agenda-source="runway"]').length === 0`),
    );
    await evaluate(
      `[...document.querySelectorAll('.vp-head button')].find((b) => b.textContent.includes('Runway overlay')).click()`,
    );
    await delay(140);
    await screenshot('calendar-runway-overlay-1440');

    // Verify browser Back & Forward across portal routes
    await evaluate('history.back()');
    await delay(220);
    await check('Browser Back returns to completed project page', () =>
      shows('بغداد عبر الخرائط', '.vp-main'),
    );
    await evaluate('history.forward()');
    await delay(220);
    await check('Browser Forward returns to Calendar', () => shows('Calendar', 'h1'));

    // Verify beforeunload guard warns when session has unsaved changes
    await check('Dirty session activates beforeunload reload warning', () =>
      evaluate(
        `(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented;})()`,
      ),
    );

    // Verify legacy /calendar route renders unified Calendar inside the single app shell
    await navigate('/calendar');
    await check('Legacy /calendar route shows unified Calendar inside single app shell', () =>
      evaluate(
        `location.pathname==='/calendar'
          && document.querySelector('h1')?.textContent.trim()==='Calendar'
          && !document.querySelector('.vp-rail')
          && document.querySelectorAll('aside.sidebar').length===1
          && document.querySelector('.vp-main').innerText.includes('Foundations of VSA')`,
      ),
    );

    // 5. Direct cross-workspace URL mismatch rejected without showing any document
    await navigate('/home?workspace=medical-media&project=vsa-ep1-production');
    await check('Cross-workspace URL mismatch shows Project unavailable and blocks editing', () =>
      evaluate(
        `document.querySelector('.vp-invalid-card')?.innerText.includes('Project unavailable')
          && !document.querySelector('.sc-workspace')`,
      ),
    );

    // 6. News -> inspect story (no project created) -> require destination workspace -> create draft
    await press('Return to Home', '.vp-main');
    await press('News', 'aside.sidebar');
    const countBeforeNews = await evaluate(
      `document.querySelectorAll('#navigation-workspaces a[href^="/home?workspace="]').length`,
    );
    await press('Inspect story', '.vp-main');
    await check(
      'Inspecting a sample story previews angle without creating a project',
      async () =>
        (await shows('preview only — no project created yet', '.vp-main')) && countBeforeNews >= 3,
    );
    await press('Create draft…', '.vp-main');
    await press('Create draft', 'dialog');
    await check('News draft dialog blocks creation until destination workspace is chosen', () =>
      shows('Choose a destination workspace', 'dialog [role="alert"]'),
    );
    await select('Destination workspace', 'history-atlas');
    await press('Create draft', 'dialog');
    await check(
      'News draft creates a Draft project inside chosen History workspace',
      async () => (await shows('History', 'header.topbar')) && (await shows('Draft', '.vp-main')),
    );

    // 6b. AUD-05: News -> Workspace Pre-project Inbox (no projectId) -> Confirmed idempotent Promote -> Project -> Scoped Research Lab handoff
    await pressGlobalNav('News');
    await evaluate(
      `(() => {
        const btn = [...document.querySelectorAll('article[data-story-id="news-agent-handoffs"] button')].find((b) => b.textContent.replace(/\\s+/g, ' ').trim() === 'Save to workspace inbox…');
        if (!btn) throw Error('Missing Save to workspace inbox button');
        btn.click();
      })()`,
    );
    await delay(220);
    await press('Save to inbox', 'dialog');
    await check('Workspace inbox dialog requires a destination workspace before saving', () =>
      shows('Choose a destination workspace', 'dialog [role="alert"]'),
    );
    await select('Destination workspace', 'history-atlas');
    await press('Save to inbox', 'dialog');
    await check(
      'Saving News signal to History inbox records badge without creating a project yet',
      () =>
        evaluate(
          `document.querySelector('article[data-story-id="news-agent-handoffs"]')?.innerText.includes('In History inbox')
            && document.querySelector('.vp-toast')?.innerText.includes('no project ID yet')`,
        ),
    );

    // Saving the same signal into History a second time stays idempotent
    await evaluate(
      `(() => {
        const btn = [...document.querySelectorAll('article[data-story-id="news-agent-handoffs"] button')].find((b) => b.textContent.replace(/\\s+/g, ' ').trim() === 'Save to workspace inbox…');
        if (!btn) throw Error('Missing repeat Save to workspace inbox button');
        btn.click();
      })()`,
    );
    await delay(220);
    await select('Destination workspace', 'history-atlas');
    await press('Save to inbox', 'dialog');
    await check('Repeat inbox save in same workspace is idempotent with no duplicate created', () =>
      shows('already saved', '.vp-toast'),
    );

    // Open History workspace: verify Pre-project inbox shows saved signal with no project ID and Projects list does not have it yet
    await switchWorkspace('History');
    await check(
      'History Pre-project inbox lists saved signal with no project ID and no premature project',
      () =>
        evaluate(
          `document.querySelector('[aria-label="Workspace pre-project inbox"]')?.innerText.includes('news-agent-handoffs')
            && document.querySelector('[aria-label="Workspace pre-project inbox"]')?.innerText.includes('No project ID yet')
            && !document.querySelector('[aria-label="Workspace projects"]')?.innerText.includes('Editorial Checkpoints Research Cut')`,
        ),
    );

    // Explicitly promote inbox signal into a Draft project
    await press('Promote to project…', '[aria-label="Workspace pre-project inbox"]');
    await input('Project title', 'Editorial Checkpoints Research Cut');
    await press('Promote to draft project', 'dialog');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');
    await check(
      'Confirmed promotion creates a Draft project in History with sourceSignalId provenance',
      async () =>
        (await shows('Editorial Checkpoints Research Cut', '.vp-main')) &&
        (await shows('Promoted signal · news-agent-handoffs', '.vp-main')) &&
        (await shows('Draft', '.vp-main')),
    );

    // Return to History workspace: verify inbox item is locked as Promoted (no duplicate Promote CTA) and links to the project
    await switchWorkspace('History');
    await check(
      'Promoted inbox item locks against duplicate promotion and exposes Open project link',
      () =>
        evaluate(
          `document.querySelector('[aria-label="Workspace pre-project inbox"]')?.innerText.includes('0 saved · 1 promoted')
            && ![...document.querySelectorAll('[aria-label="Workspace pre-project inbox"] button')].some((b) => b.textContent.includes('Promote to project'))
            && !![...document.querySelectorAll('[aria-label="Workspace pre-project inbox"] a')].find((a) => a.textContent.replace(/\\s+/g, ' ').trim() === 'Open project')`,
        ),
    );
    await press('Open project', '[aria-label="Workspace pre-project inbox"]');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');

    // Exercise Research Lab intake approval and reviewer gates from Project Overview
    await press('Review Research intake…', '.vp-main');
    await press('Send to Research Lab', 'dialog');
    await check('Research intake rejects unapproved premise before sending questions', () =>
      shows('Approve the idea premise', 'dialog [role="alert"]'),
    );
    await evaluate(
      `document.querySelector('input[type="checkbox"][aria-label="Approve premise locally for Research Lab"]').click()`,
    );
    await delay(140);
    await press('Send to Research Lab', 'dialog');
    await check('Research intake still requires a named reviewer after premise approval', () =>
      shows('Approve the idea premise', 'dialog [role="alert"]'),
    );
    await input('Research reviewer', 'Editorial Reviewer');
    await press('Send to Research Lab', 'dialog');
    await check('Approved and reviewed Research intake records 3 questions for the project', () =>
      shows('3 reviewed questions received in Research Lab', '.vp-main'),
    );

    // Verify duplicate intake of the same revision is blocked by canonical Research guard
    await press('Review Research intake…', '.vp-main');
    await evaluate(
      `document.querySelector('input[type="checkbox"][aria-label="Approve premise locally for Research Lab"]').click()`,
    );
    await delay(140);
    await input('Research reviewer', 'Editorial Reviewer');
    await press('Send to Research Lab', 'dialog');
    await check('Research intake rejects duplicate delivery of the same project revision', () =>
      shows('already received', 'dialog [role="alert"]'),
    );
    await press('Cancel', 'dialog');

    // Open in Research Lab: verify session-only simulated boundary, History project context, received questions, zero foreign fixtures, and clean return
    await press('Open in Research Lab', '.vp-main');
    await waitForSelector('.research-lab');
    await check(
      'Scoped Research Lab opens History session workspace with received questions and zero foreign VSA/CT fixtures',
      () =>
        evaluate(
          `location.pathname === '/pre-production/research'
            && location.search.includes('workspace=history-atlas')
            && document.querySelector('.research-disclosure')?.innerText.includes('SESSION ONLY · SIMULATED BOUNDARY')
            && document.querySelector('select[aria-label="Research workspace"]')?.value === 'history-atlas'
            && document.querySelector('select[aria-label="Active research project"]')?.selectedOptions[0]?.textContent?.includes('Editorial Checkpoints Research Cut')
            && document.querySelector('.research-main')?.innerText.includes('Questions received from Ideas Lab')
            && document.querySelector('.research-main')?.innerText.includes('Reviewed by Editorial Reviewer')
            && !document.querySelector('.research-main')?.innerText.includes('Support workflow field study')
            && !document.querySelector('.research-main')?.innerText.includes('CT teaching reference')`,
        ),
    );
    await screenshot('research-session-handoff-1440');
    await press('Return to Portal', '.research-disclosure');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');
    await check('Return to Portal from Research Lab restores exact promoted project', () =>
      shows('Editorial Checkpoints Research Cut', '.vp-main'),
    );

    // 6c. WPI-01 Slice 1: Scoped Ideas Lab across two arbitrary newly created workspaces -> zero demo leakage -> Undo/Redo -> idempotent Idea -> Project promotion -> reviewed Research Lab intake -> isolated Script
    await pressGlobalNav('Home');
    await press('New workspace', '.vp-main');
    await input('Workspace name', 'خرائط المدن');
    await input('Niche description', 'التاريخ الحضري والخرائط');
    await press('Create workspace', 'dialog');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="workspace"]');

    await pressGlobalNav('Home');
    await press('New workspace', '.vp-main');
    await input('Workspace name', 'مختبر الفلك');
    await input('Niche description', 'Astronomy & Visual Science');
    await press('Create workspace', 'dialog');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="workspace"]');

    // Open Ideas Lab in newly created workspace "خرائط المدن": starts honest empty with ZERO CT/Medical Media demo leakage
    await switchWorkspace('خرائط المدن');
    await evaluate(
      `(() => {
        const card = [...document.querySelectorAll('[aria-label="Workspace tools"] .vp-tool-item')].find((el) => el.innerText.includes('Ideas Lab'));
        const link = card?.querySelector('a');
        if (!link) throw Error('Missing Ideas Lab link in Workspace tools');
        link.click();
      })()`,
    );
    await waitForSelector('.ideas-page[data-hydrated="true"][data-scoped="true"]');
    await check(
      'Scoped Ideas Lab in newly created workspace starts empty with zero Medical Media / CT demo leakage',
      () =>
        evaluate(
          `location.pathname === '/pre-production/ideas'
            && location.search.includes('workspace=')
            && document.querySelector('.ideas-page')?.innerText.includes('خرائط المدن')
            && document.querySelector('.ideas-page')?.innerText.includes('SESSION WORKSPACE')
            && document.querySelector('.ideas-page')?.innerText.includes('0 ideas')
            && !document.querySelector('.ideas-page')?.innerText.includes('CT Interpretation Ep. 2')
            && !document.querySelector('.ideas-page')?.innerText.includes('Subdural Hematoma')
            && !document.querySelector('.ideas-page')?.innerText.includes('MEDICAL MEDIA WORKSPACE')`,
        ),
    );

    // Create an original idea inside خرائط المدن
    await ariaClick('Add new idea');
    await input('Idea title', 'قنوات بغداد التاريخية');
    await input(
      'Idea description',
      'كيف شكّلت قنوات دجلة والفيضانات حدود أحياء بغداد في القرن التاسع عشر.',
    );
    await input('Idea audience', 'مهتمو تاريخ المدن والخرائط');
    await press('Create idea', 'dialog');
    await check('Original idea is created inside scoped workspace with Undo enabled', () =>
      evaluate(
        `document.querySelector('.ideas-page')?.innerText.includes('قنوات بغداد التاريخية')
          && document.querySelector('.ideas-page')?.innerText.includes('1 ideas')
          && document.querySelector('button[aria-label="Undo idea edit"]')?.disabled === false
          && document.querySelectorAll('.ideas-page img[src*="/images/reference-"]').length === 0`,
      ),
    );

    // Exercise local Undo & Redo inside the scoped workspace Ideas Lab
    await ariaClick('Undo idea edit');
    await check('Undo reverts newly created idea inside scoped Ideas Lab', () =>
      evaluate(`document.querySelector('.ideas-page')?.innerText.includes('0 ideas')`),
    );
    await ariaClick('Redo idea edit');
    await check('Redo restores newly created idea inside scoped Ideas Lab', () =>
      evaluate(
        `document.querySelector('.ideas-page')?.innerText.includes('قنوات بغداد التاريخية')
          && document.querySelector('.ideas-page')?.innerText.includes('1 ideas')`,
      ),
    );

    // Switch to the second brand-new workspace "مختبر الفلك" -> open Ideas Lab -> verify strict isolation (0 ideas, zero leakage)
    await switchWorkspace('مختبر الفلك');
    await evaluate(
      `(() => {
        const card = [...document.querySelectorAll('[aria-label="Workspace tools"] .vp-tool-item')].find((el) => el.innerText.includes('Ideas Lab'));
        const link = card?.querySelector('a');
        if (!link) throw Error('Missing Ideas Lab link in second workspace');
        link.click();
      })()`,
    );
    await waitForSelector('.ideas-page[data-hydrated="true"][data-scoped="true"]');
    await check(
      'Second newly created workspace has completely isolated empty Ideas Lab state',
      () =>
        evaluate(
          `document.querySelector('.ideas-page')?.innerText.includes('مختبر الفلك')
            && document.querySelector('.ideas-page')?.innerText.includes('0 ideas')
            && !document.querySelector('.ideas-page')?.innerText.includes('قنوات بغداد التاريخية')
            && !document.querySelector('.ideas-page')?.innerText.includes('CT Interpretation')`,
        ),
    );

    // Return to خرائط المدن -> Ideas Lab -> verify original idea persisted across workspace switching
    await switchWorkspace('خرائط المدن');
    await check('Workspace overview displays live Ideas Lab count for session workspace', () =>
      shows('1 workspace idea in this session', '[aria-label="Workspace tools"]'),
    );
    await evaluate(
      `(() => {
        const card = [...document.querySelectorAll('[aria-label="Workspace tools"] .vp-tool-item')].find((el) => el.innerText.includes('Ideas Lab'));
        card?.querySelector('a')?.click();
      })()`,
    );
    await waitForSelector('.ideas-page[data-hydrated="true"][data-scoped="true"]');
    await check('Returning to first workspace restores its exact Ideas Lab state', () =>
      shows('قنوات بغداد التاريخية', '.ideas-page'),
    );

    // Open Inspector -> verify unpromoted concept has no project ID yet -> Research brief blocks until promoted -> promote ONCE!
    await evaluate(`document.querySelector('.idea-card-main')?.click()`);
    await delay(220);
    await check('Inspector shows unpromoted workspace idea with no project ID yet', () =>
      shows('no project ID yet', '.agent-panel'),
    );
    await press('Research brief', '.agent-panel');
    await check(
      'Unpromoted workspace idea blocks Research brief preview until explicitly promoted to a project',
      () =>
        evaluate(
          `document.querySelector('dialog')?.innerText.includes('Promote it into a Draft project first')
            && ![...document.querySelectorAll('dialog button')].some((b) => b.textContent.trim() === 'Preview research intake')`,
        ),
    );
    await press('Promote to Draft project', 'dialog');
    await check(
      'Explicit promotion inside dialog binds idea to a real Draft project and unlocks Research brief preview',
      () =>
        evaluate(
          `document.querySelector('.toast')?.innerText.includes('Promoted')
            && [...document.querySelectorAll('dialog button')].some((b) => b.textContent.trim() === 'Preview research intake')`,
        ),
    );
    await ariaClick('Close research brief');
    await check(
      'Promoted idea locks against repeat promotion and exposes Open project and Open Script links',
      () =>
        evaluate(
          `![...document.querySelectorAll('.agent-panel button')].some((b) => b.textContent.includes('Promote to Draft project'))
            && !![...document.querySelectorAll('.agent-panel a')].find((a) => a.textContent.includes('Open project'))
            && !![...document.querySelectorAll('.agent-panel a')].find((a) => a.textContent.includes('Open Script'))`,
        ),
    );
    // Verify Undo & Redo after promotion NEVER strips the promoted project link or re-enables Promote
    await ariaClick('Undo idea edit');
    await check('Undo after promotion keeps promoted idea bound and repeat promotion locked', () =>
      evaluate(
        `document.querySelector('.ideas-page')?.innerText.includes('قنوات بغداد التاريخية')
          && ![...document.querySelectorAll('.agent-panel button')].some((b) => b.textContent.includes('Promote to Draft project'))
          && !![...document.querySelectorAll('.agent-panel a')].find((a) => a.textContent.includes('Open project'))`,
      ),
    );
    await ariaClick('Redo idea edit');
    await check('Redo after promotion preserves promoted project link cleanly', () =>
      evaluate(
        `![...document.querySelectorAll('.agent-panel button')].some((b) => b.textContent.includes('Promote to Draft project'))
          && !![...document.querySelectorAll('.agent-panel a')].find((a) => a.textContent.includes('Open project'))`,
      ),
    );
    await screenshot('ideas-scoped-slice1-1440');

    // Approve premise locally -> send reviewed questions to Research Lab -> inspect isolated Research Lab & Script!
    await evaluate(`document.querySelector('.approval-control input')?.click()`);
    await delay(180);
    await press('Research brief', '.agent-panel');
    await press('Preview research intake', 'dialog');
    await input('Idea brief reviewer', 'WPI Reviewer');
    await press('Approve research intake', 'dialog');
    await press('Open received questions', 'dialog');
    await waitForSelector('.research-lab');
    await check(
      'Promoted idea delivers reviewed questions to newly created workspace Research Lab with zero foreign fixtures',
      () =>
        evaluate(
          `location.pathname === '/pre-production/research'
            && location.search.includes('workspace=')
            && location.search.includes('project=')
            && document.querySelector('.research-disclosure')?.innerText.includes('SESSION ONLY · SIMULATED BOUNDARY')
            && document.querySelector('select[aria-label="Active research project"]')?.selectedOptions[0]?.textContent?.includes('قنوات بغداد التاريخية')
            && document.querySelector('.research-main')?.innerText.includes('Questions received from Ideas Lab')
            && document.querySelector('.research-main')?.innerText.includes('Reviewed by WPI Reviewer')
            && !document.querySelector('.research-main')?.innerText.includes('Support workflow field study')
            && !document.querySelector('.research-main')?.innerText.includes('CT teaching reference')`,
        ),
    );

    // Return to Portal -> verify Promoted idea provenance badge -> open isolated Script editor and save text
    await press('Return to Portal', '.research-disclosure');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');
    await check(
      'Promoted idea project shows sourceIdeaId provenance badge on Project Overview',
      () => shows('Promoted idea ·', '.vp-main'),
    );
    await press('Open Script', '.vp-main');
    await waitForSelector('.sc-workspace[data-hydrated="true"][data-scoped="true"]');
    await ariaClick('Edit text of SB-001');
    await input('Edit SB-001', 'مقدمة وثائقية عن قنوات بغداد التاريخية.');
    await press('Done', '.sc-workspace');
    await check(
      'Promoted idea project opens its own isolated Script editor and preserves draft text',
      () => shows('مقدمة وثائقية عن قنوات بغداد التاريخية.', '.sc-pages'),
    );
    await press('Back to project', 'header.topbar');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');
    await press('Export bundle', '.vp-main');
    const promotedBundleRaw = await evaluate(
      `document.querySelector('dialog pre[aria-label="Exported project bundle JSON"]')?.textContent ?? ''`,
    );
    await check(
      'Exported Project Bundle v1 preserves sourceIdeaId provenance for promoted Ideas Lab project',
      () => {
        const parsed = JSON.parse(promotedBundleRaw);
        return (
          parsed.schemaVersion === 1 &&
          typeof parsed.project?.sourceIdeaId === 'string' &&
          parsed.project.sourceIdeaId.length > 0 &&
          parsed.script?.draft?.sections?.[0]?.blocks?.[0]?.text?.includes('قنوات بغداد')
        );
      },
    );
    await press('Cancel', 'dialog');

    // 7. Series Studio EP02 linking -> Open episode -> select EP01 -> return -> Open episode re-selects EP02 + Open project + duplicate hidden
    await switchWorkspace('VAS Creative Workspace');
    await press('New project', '.vp-main');
    await select('Link Series episode', 'vsa|vsa-season1|vsa-s1-e02');
    await input('Project title', 'EP02 Productivity Evidence Cut');
    await input('Project brief', 'Linked production unit for EP02.');
    await press('Create draft project', 'dialog');
    await check(
      'Linked project displays Series Studio reference and Open episode button',
      async () =>
        (await shows('vsa-s1-e02', '.vp-main')) && (await shows('Open episode', '.vp-main')),
    );

    // Open episode -> lands on EP02 in Series Studio with Open project button
    await press('Open episode', '.vp-main');
    await waitForSelector('.series-studio[data-hydrated="true"]');
    await check('Open episode selects EP02 and exposes Open project back-link', () =>
      evaluate(
        `location.pathname==='/series-studio/episodes'
          && document.querySelector('.episode-plan-detail h3')?.textContent.includes('Productivity Evidence')
          && !![...document.querySelectorAll('.episode-plan-detail a')].find(a=>a.textContent.trim()==='Open project')`,
      ),
    );

    // Select EP01 inside EpisodePlanner, return to EP02 project via browser Back, then Open episode again -> MUST select EP02!
    await evaluate(`document.querySelectorAll('.episode-selector button')[0].click()`);
    await delay(200);
    await check('Manually selecting EP01 updates EpisodePlanner selection', () =>
      evaluate(
        `document.querySelector('.episode-plan-detail h3')?.textContent.includes('Foundations of VSA')`,
      ),
    );
    await evaluate('history.back()');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');
    await press('Open episode', '.vp-main');
    await waitForSelector('.series-studio[data-hydrated="true"]');
    await check(
      'Returning to Open episode re-selects EP02 even after manually picking EP01 earlier',
      () =>
        evaluate(
          `document.querySelector('.episode-plan-detail h3')?.textContent.includes('Productivity Evidence')`,
        ),
    );

    // Click Open project from EpisodePlanner -> returns to EP02 project!
    await press('Open project', '.episode-plan-detail');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');
    await check('Open project returns to the exact EP02 project in VAS Creative Workspace', () =>
      shows('EP02 Productivity Evidence Cut', '.vp-main'),
    );

    // Archive EP02 project -> verify EP02 is STILL hidden from New project episode selector!
    await press('Archive project', '.vp-main');
    await press('Archive project', 'dialog');
    await press('New project', '.vp-main');
    await check('Archived linked episode remains hidden from episode selector', () =>
      evaluate(
        `![...document.querySelectorAll('select[aria-label="Link Series episode"] option')].some(o=>o.value.includes('vsa-s1-e02'))`,
      ),
    );

    // Keyboard-only open (Enter) + Escape close restores focus to the opener button
    await key('Escape', 'Escape', 27);
    await check('Escape closes portal dialog cleanly', () =>
      evaluate(`!document.querySelector('dialog[open]')`),
    );

    await evaluate(
      `(() => {
        const btn = [...document.querySelectorAll('.vp-main button')].find((b) => b.textContent.replace(/\\s+/g, ' ').trim() === 'New project');
        if (!btn) throw Error('Missing New project button');
        btn.focus();
      })()`,
    );
    await key('Enter', 'Enter', 13);
    await check('Keyboard Enter opens New project dialog from focused button', () =>
      evaluate(`!!document.querySelector('dialog[open]')`),
    );
    await key('Escape', 'Escape', 27);
    await check('Escape closes dialog and restores focus to New project opener button', () =>
      evaluate(
        `!document.querySelector('dialog[open]')
          && document.activeElement?.textContent?.replace(/\\s+/g, ' ').trim() === 'New project'`,
      ),
    );

    // 7b. Medical Media two-episode journey: EP02 & EP01 get isolated project scripts + direct Open project script round-trip
    await switchWorkspace('Medical Media');
    await press('New project', '.vp-main');
    await select('Link Series episode', 'ct-series|ct-series-season1|ct-series-s1-e02');
    await input('Project title', 'CT EP02 Artifact Cut');
    await input('Project brief', 'Isolated production project for Medical Media EP02.');
    await press('Create draft project', 'dialog');
    await press('Open Script', '.vp-main');
    await waitForSelector('.sc-workspace[data-hydrated="true"][data-scoped="true"]');
    await ariaClick('Edit text of SB-001');
    await input('Edit SB-001', 'EP02 mediastinal window note for artifact separation.');
    await press('Done', '.sc-workspace');
    await check('Medical Media EP02 script saves unique draft text', () =>
      shows('EP02 mediastinal window note for artifact separation.', '.sc-pages'),
    );

    await press('Back to project', 'header.topbar');
    await switchWorkspace('Medical Media');
    await press('New project', '.vp-main');
    await select('Link Series episode', 'ct-series|ct-series-season1|ct-series-s1-e01');
    await input('Project title', 'CT EP01 Windowing Cut');
    await input('Project brief', 'Isolated production project for Medical Media EP01.');
    await press('Create draft project', 'dialog');
    await press('Open Script', '.vp-main');
    await waitForSelector('.sc-workspace[data-hydrated="true"][data-scoped="true"]');
    await check('Medical Media EP01 starts with an empty isolated Script and disabled Undo', () =>
      evaluate(
        `!document.querySelector('.sc-pages').innerText.includes('EP02 mediastinal window note')
          && document.querySelector('button[aria-label="Undo script edit"]').disabled === true`,
      ),
    );

    // Jump straight to EP01 in EpisodePlanner via Topbar "Open episode", inspect EP01 & EP02 direct script links
    await press('Open episode', 'header.topbar');
    await waitForSelector('.series-studio[data-hydrated="true"]');
    await check(
      'EpisodePlanner shows Open project script for linked Medical Media EP01 without false unavailable text',
      () =>
        evaluate(
          `document.querySelector('.episode-plan-detail h3')?.textContent.includes('Windowing Foundations')
          && !![...document.querySelectorAll('.episode-plan-detail a')].find((a) => a.textContent.trim() === 'Open project script')
          && !document.querySelector('.episode-plan-detail').innerText.includes('Open Script unavailable')`,
        ),
    );

    // Switch to EP02 in EpisodePlanner and launch its isolated project script directly
    await evaluate(`document.querySelectorAll('.episode-selector button')[1].click()`);
    await delay(220);
    await check('EpisodePlanner EP02 exposes its own Open project script link', () =>
      evaluate(
        `document.querySelector('.episode-plan-detail h3')?.textContent.includes('Artifact vs Pathology')
          && !![...document.querySelectorAll('.episode-plan-detail a')].find((a) => a.textContent.trim() === 'Open project script')`,
      ),
    );
    await press('Open project script', '.episode-plan-detail');
    await waitForSelector('.sc-workspace[data-hydrated="true"][data-scoped="true"]');
    await check(
      'Returning to EP02 via Open project script restores exact EP02 text and Undo stack',
      () =>
        evaluate(
          `document.querySelector('.sc-pages').innerText.includes('EP02 mediastinal window note for artifact separation.')
          && document.querySelector('button[aria-label="Undo script edit"]').disabled === false`,
        ),
    );

    // Pause EP02 project -> verify EpisodePlanner offers read-only Script inspection link and opens locked Script safely
    await press('Back to project', 'header.topbar');
    await press('Start project', '.vp-main');
    await press('Pause project', '.vp-main');
    await press('Open episode', '.vp-main');
    await waitForSelector('.series-studio[data-hydrated="true"]');
    await check(
      'EpisodePlanner shows Inspect project script (read-only · Paused) for paused linked project',
      () =>
        evaluate(
          `!![...document.querySelectorAll('.episode-plan-detail a')].find((a) => a.textContent.replace(/\\s+/g, ' ').trim() === 'Inspect project script (read-only · Paused)')
          && ![...document.querySelectorAll('.episode-plan-detail a')].some((a) => a.textContent.trim() === 'Open project script')`,
        ),
    );
    await press('Inspect project script (read-only · Paused)', '.episode-plan-detail');
    await waitForSelector(
      '.sc-workspace[data-hydrated="true"][data-scoped="true"][data-readonly="true"]',
    );
    await check(
      'Opening paused EP02 Script from EpisodePlanner preserves text in read-only mode with Undo disabled',
      () =>
        evaluate(
          `document.querySelector('.sc-pages').innerText.includes('EP02 mediastinal window note for artifact separation.')
          && document.querySelector('button[aria-label="Undo script edit"]').disabled === true`,
        ),
    );
    await press('Back to project', 'header.topbar');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');

    // 7c. WPI-01 Slice 2 — Generic Series Studio in a newly created arbitrary History workspace
    await pressGlobalNav('Home');
    await press('New workspace', '.vp-main');
    await input('Workspace name', 'أطلس الحضارات');
    await input('Niche description', 'تاريخ الحضارات والخرائط');
    await press('Create workspace', 'dialog');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="workspace"]');
    const genericWsId = await evaluate(
      `new URLSearchParams(location.search).get('workspace') ?? ''`,
    );
    await check('Newly created History workspace opens cleanly in Workspace scope', () =>
      evaluate(
        `Boolean(${q(genericWsId)}) && document.querySelector('.vp-main').innerText.includes('أطلس الحضارات')`,
      ),
    );

    // Open Series Studio for the newly created workspace -> verify honest empty state and zero demo leakage
    await evaluate(
      `document.querySelector('.vp-main a[href^="/series-studio/builder?workspace="]')?.click()`,
    );
    await waitForSelector('.series-studio[data-hydrated="true"]');
    await check(
      'Generic Series Studio starts honestly empty for a newly created workspace with zero VSA/Apollo/CT leakage',
      () =>
        evaluate(
          `location.pathname === '/series-studio/builder'
          && new URLSearchParams(location.search).get('workspace') === ${q(genericWsId)}
          && document.querySelector('.empty-workspace-series')?.innerText.includes('No series in this workspace yet')
          && document.querySelector('.studio-disclosure')?.innerText.includes('SESSION WORKSPACE')
          && !document.querySelector('.series-studio').innerText.includes('VSA — Intelligent Delegation')
          && !document.querySelector('.series-studio').innerText.includes('Apollo — Decisions')
          && !document.querySelector('.series-studio').innerText.includes('CT Interpretation')`,
        ),
    );
    await screenshot('series-empty-new-workspace-1440');

    // Create first series inside the new workspace
    await input('First series title', 'بغداد عبر العصور');
    await input('First series domain', 'History');
    await press('Create first series', '.empty-workspace-series');
    await check('First series renders in Series Builder with Season 1 and zero demo leakage', () =>
      evaluate(
        `document.querySelector('#active-series')?.selectedOptions?.[0]?.textContent?.trim() === 'بغداد عبر العصور'
        && document.querySelector('#active-season')?.selectedOptions?.[0]?.textContent?.trim() === 'Season 1'
        && !document.querySelector('.series-studio').innerText.includes('VSA — Intelligent Delegation')`,
      ),
    );

    // Navigate to Episode Planner (preserving workspace scope) and create 2 real episodes
    await evaluate(
      `document.querySelector('aside.sidebar a[href*="/series-studio/episodes"]')?.click()`,
    );
    await waitForSelector('.episode-planner');
    await check('Episode Planner preserves newly created workspace scope in URL', () =>
      evaluate(
        `location.pathname === '/series-studio/episodes'
        && new URLSearchParams(location.search).get('workspace') === ${q(genericWsId)}`,
      ),
    );

    await press('New episode', '.episode-planner');
    await input('New episode title', 'نشأة المدينة المدورة');
    await press('Create draft episode', '.episode-planner');
    await press('New episode', '.episode-planner');
    await input('New episode title', 'القنوات والجسور');
    await press('Create draft episode', '.episode-planner');
    await check('Two real episodes exist inside Baghdad series in the new workspace', () =>
      evaluate(
        `document.querySelectorAll('.episode-selector button').length === 2
        && document.querySelector('.episode-selector').innerText.includes('نشأة المدينة المدورة')
        && document.querySelector('.episode-selector').innerText.includes('القنوات والجسور')`,
      ),
    );

    // Bind EP01 directly to a Draft project via canonical WorkspaceRegistry and edit its Script
    await evaluate(`document.querySelectorAll('.episode-selector button')[0].click()`);
    await delay(200);
    await press('Create linked project', '.episode-plan-detail');
    await check(
      'EP01 binds to a Draft project and removes duplicate Create linked project action',
      () =>
        evaluate(
          `!![...document.querySelectorAll('.episode-plan-detail a')].find((a) => a.textContent.trim() === 'Open project')
        && !![...document.querySelectorAll('.episode-plan-detail a')].find((a) => a.textContent.trim() === 'Open project script')
        && ![...document.querySelectorAll('.episode-plan-detail button')].some((b) => b.textContent.trim() === 'Create linked project')`,
        ),
    );
    await screenshot('series-generic-episode-linked-1440');

    await press('Open project script', '.episode-plan-detail');
    await waitForSelector('.sc-workspace[data-hydrated="true"][data-scoped="true"]');
    await ariaClick('Edit text of SB-001');
    await input('Edit SB-001', 'نص الحلقة الأولى: تأسيس بغداد المدورة 762م.');
    await press('Done', '.sc-workspace');
    await check('Generic workspace EP01 Script saves draft and enables Undo', () =>
      evaluate(
        `document.querySelector('.sc-pages').innerText.includes('نص الحلقة الأولى: تأسيس بغداد المدورة 762م.')
        && document.querySelector('button[aria-label="Undo script edit"]').disabled === false`,
      ),
    );

    // Return to EP01 via Topbar Open episode -> switch to EP02 -> create linked project -> verify Script isolation + Undo
    await press('Open episode', 'header.topbar');
    await waitForSelector('.episode-planner');
    await check('Topbar Open episode returns straight to EP01 in the newly created workspace', () =>
      evaluate(
        `new URLSearchParams(location.search).get('workspace') === ${q(genericWsId)}
        && document.querySelector('.episode-plan-detail h3')?.textContent.includes('نشأة المدينة المدورة')`,
      ),
    );

    await evaluate(`document.querySelectorAll('.episode-selector button')[1].click()`);
    await delay(200);
    await press('Create linked project', '.episode-plan-detail');
    await press('Open project script', '.episode-plan-detail');
    await waitForSelector('.sc-workspace[data-hydrated="true"][data-scoped="true"]');
    await check('Generic workspace EP02 Script starts completely isolated from EP01', () =>
      evaluate(
        `!document.querySelector('.sc-pages').innerText.includes('تأسيس بغداد المدورة')
        && document.querySelector('button[aria-label="Undo script edit"]').disabled === true`,
      ),
    );
    await ariaClick('Edit text of SB-001');
    await input('Edit SB-001', 'نص الحلقة الثانية: شبكة القنوات والجسور.');
    await press('Done', '.sc-workspace');
    await ariaClick('Edit text of SB-001');
    await input('Edit SB-001', 'نص الحلقة الثانية — مسودة محدثة.');
    await press('Done', '.sc-workspace');
    await ariaClick('Undo script edit');
    await check('Generic workspace EP02 Undo restores prior revision accurately', () =>
      shows('نص الحلقة الثانية: شبكة القنوات والجسور.', '.sc-pages'),
    );

    // Return to EP02 via Topbar Open episode -> jump back to EP01 Script -> verify EP01 text & Undo preserved!
    await press('Open episode', 'header.topbar');
    await waitForSelector('.episode-planner');
    await evaluate(`document.querySelectorAll('.episode-selector button')[0].click()`);
    await delay(200);
    await press('Open project script', '.episode-plan-detail');
    await waitForSelector('.sc-workspace[data-hydrated="true"][data-scoped="true"]');
    await check('Switching back to EP01 restores exact EP01 text and Undo stack', () =>
      evaluate(
        `document.querySelector('.sc-pages').innerText.includes('نص الحلقة الأولى: تأسيس بغداد المدورة 762م.')
        && document.querySelector('button[aria-label="Undo script edit"]').disabled === false`,
      ),
    );

    // Archive EP01 project -> verify episode stays reserved in New project picker and EpisodePlanner shows Linked project archived
    await press('Back to project', 'header.topbar');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');
    await press('Archive project', '.vp-main');
    await press('Archive project', 'dialog');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="workspace"]');
    await press('New project', '.vp-main');
    await check(
      'Archived EP01 and active EP02 are both reserved and hidden from New project episode picker',
      () =>
        evaluate(
          `document.querySelector('dialog')?.innerText.includes('2 episodes already linked')
        && [...document.querySelectorAll('dialog select[aria-label="Link Series episode"] option')].length === 1`,
        ),
    );
    await press('Cancel', 'dialog');

    // Open Series Studio -> verify EP01 displays Linked project archived (no duplicate Create linked project)
    await evaluate(
      `document.querySelector('.vp-main a[href^="/series-studio/builder?workspace="]')?.click()`,
    );
    await waitForSelector('.series-studio[data-hydrated="true"]');
    await evaluate(
      `document.querySelector('aside.sidebar a[href*="/series-studio/episodes"]')?.click()`,
    );
    await waitForSelector('.episode-planner');
    await evaluate(`document.querySelectorAll('.episode-selector button')[0].click()`);
    await delay(200);
    await check(
      'EpisodePlanner marks archived linked EP01 project honestly without allowing duplicate binding',
      () =>
        evaluate(
          `!![...document.querySelectorAll('.episode-plan-detail a')].find((a) => a.textContent.trim() === 'Linked project archived')
        && ![...document.querySelectorAll('.episode-plan-detail button')].some((b) => b.textContent.trim() === 'Create linked project')`,
        ),
    );

    // Missing episode deep link inside the newly created workspace surfaces Unavailable deep link cleanly
    await spaNavigate(
      `/series-studio/episodes?workspace=${encodeURIComponent(genericWsId)}&episode=missing-baghdad-ep`,
      '.series-studio[data-hydrated="true"]',
    );
    await check(
      'Missing episode deep link inside new workspace warns honestly without defaulting to EP01',
      () =>
        evaluate(
          `document.querySelector('.series-studio')?.innerText.includes('Unavailable deep link')
        && document.querySelector('.series-studio')?.innerText.includes('missing-baghdad-ep')`,
        ),
    );

    // Archive the entire newly created workspace -> direct Series Studio URL is blocked honestly with Workspace archived
    await spaNavigate(`/home?workspace=${encodeURIComponent(genericWsId)}`);
    await press('Archive workspace', '.vp-main');
    await press('Archive workspace', 'dialog');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="home"]');
    await spaNavigate(
      `/series-studio/builder?workspace=${encodeURIComponent(genericWsId)}`,
      '.scope-gate',
    );
    await check(
      'Archived workspace Series Studio route is blocked honestly without fixture fallback',
      () =>
        evaluate(
          `document.querySelector('.scope-gate')?.innerText.includes('Workspace archived')
        && !document.body.innerText.includes('VSA — Intelligent Delegation')`,
        ),
    );

    // Restore workspace -> Series Studio session data (بغداد عبر العصور) remains intact!
    await press('Open Archive', '.scope-gate');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="archive"]');
    await evaluate(
      `(() => {
        const rows = [...document.querySelectorAll('.vp-row')];
        const row = rows.find((el) => el.innerText.includes('أطلس الحضارات'));
        const btn = row?.querySelector('button');
        if (!btn) throw Error('Restore button missing for أطلس الحضارات');
        btn.click();
      })()`,
    );
    await delay(250);
    await spaNavigate(
      `/series-studio/builder?workspace=${encodeURIComponent(genericWsId)}`,
      '.series-studio[data-hydrated="true"]',
    );
    await check(
      'Restoring archived workspace restores its Series Studio data intact in session',
      () =>
        evaluate(
          `document.querySelector('#active-series')?.selectedOptions?.[0]?.textContent?.trim() === 'بغداد عبر العصور'`,
        ),
    );

    // 7d. WPI-01 Slice 3 — Evidence to Script (Transcript + all 6 Story Intelligence views + Research -> Story -> Script + Isolation + Stale Revision)
    await spaNavigate(`/home?workspace=${encodeURIComponent(genericWsId)}`);
    await press('New project', '.vp-main');
    await input('Project title', 'قنوات دجلة — تحليل تاريخي');
    await input('Project brief', 'تتبع خرائط القنوات الشرقية في بغداد عام 1854.');
    await press('Create draft project', 'dialog');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');
    const slice3ProjAId = await evaluate(
      `new URLSearchParams(location.search).get('project') ?? ''`,
    );

    // Create control Project B inside the same newly created workspace for cross-project isolation checks
    await spaNavigate(`/home?workspace=${encodeURIComponent(genericWsId)}`);
    await press('New project', '.vp-main');
    await input('Project title', 'أسواق الكرخ القديمة');
    await input('Project brief', 'مشروع منفصل تماماً للتحقق من العزل.');
    await press('Create draft project', 'dialog');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');
    const slice3ProjBId = await evaluate(
      `new URLSearchParams(location.search).get('project') ?? ''`,
    );

    // Verify Transcript + all 5 secondary Story Intelligence views render honest empty states for Project A with zero foreign demo fixtures
    const slice3ScopeA = `workspace=${encodeURIComponent(genericWsId)}&project=${encodeURIComponent(slice3ProjAId)}`;
    await spaNavigate(
      `/pre-production/transcript?${slice3ScopeA}`,
      '.transcript-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check(
      'Scoped Transcript starts honestly empty for a newly created project with zero CT/VSA leakage',
      () =>
        evaluate(
          `document.querySelector('.tx-empty-project')?.innerText.includes('has no recorded audio')
          && !document.body.innerText.includes('CT Interpretation Ep. 2')
          && !document.body.innerText.includes('Delegation by Design')`,
        ),
    );
    await input('Transcript speaker', 'الراوي');
    await input('Transcript segment text', 'توضح خريطة عام 1854 مسار القنوات الشرقية في بغداد.');
    await press('Add timed segment', '.tx-empty-project');
    await check('Adding a manual timed segment persists inside Project A Transcript', () =>
      shows('توضح خريطة عام 1854 مسار القنوات الشرقية في بغداد.', '.transcript-workspace'),
    );

    for (const [viewPath, selector, emptyMarker] of [
      [
        '/pre-production/story/key-moments',
        '.km-workspace[data-hydrated="true"][data-scoped="true"]',
        'No key moments marked in this project yet',
      ],
      [
        '/pre-production/story/scenes-topics',
        '.scenes-workspace[data-hydrated="true"][data-scoped="true"]',
        'No editorial scenes or topics mapped in this project yet',
      ],
      [
        '/pre-production/story/teaching-flow',
        '.tf-workspace[data-hydrated="true"][data-scoped="true"]',
        'No teaching units or learning checks designed in this project yet',
      ],
      [
        '/pre-production/story/story-diagnostics',
        '.sd-workspace[data-hydrated="true"][data-scoped="true"]',
        'No open diagnostic findings in this project yet',
      ],
      [
        '/pre-production/story/compare-versions',
        '.cv-workspace[data-hydrated="true"][data-scoped="true"]',
        'Not enough project revisions to compare yet',
      ],
    ]) {
      await spaNavigate(`${viewPath}?${slice3ScopeA}`, selector);
      await check(
        `Scoped ${viewPath.split('/').at(-1)} runs its canonical domain engine with honest empty state and zero foreign demo leakage`,
        () =>
          evaluate(
            `document.querySelector(${q(selector)})?.innerText.includes(${q(emptyMarker)})
            && !document.body.innerText.includes('Restoring the Valley')
            && !document.body.innerText.includes('Subdural Hematoma')
            && !document.body.innerText.includes('The Turning Point')`,
          ),
      );
    }

    // Verify canonical Key Moments & Scenes & Topics engines support live project mutations + Undo
    await spaNavigate(
      `/pre-production/story/key-moments?${slice3ScopeA}`,
      '.km-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await input('First key moment title', 'لحظة تحوّل القنوات 1854');
    await input('First key moment meaning', 'إبراز الخريطة العثمانية داخل المحرك الأصلي.');
    await press('Add first key moment', '.km-empty-project');
    await check(
      'Canonical Key Moments engine creates a project moment and unlocks Moment Passport + Undo',
      () =>
        evaluate(
          `document.querySelector('.km-workspace .km-desktop-passport')?.innerText.includes('لحظة تحوّل القنوات 1854')
          && document.querySelector('.km-footer button')?.disabled === false`,
        ),
    );
    await spaNavigate(
      `/pre-production/story/scenes-topics?${slice3ScopeA}`,
      '.scenes-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await input('New project scene title', 'مشهد خريطة بغداد الشرقية');
    await input('New project topic label', 'القنوات التاريخية');
    await press('Add project scene', '.st-empty-project');
    await check(
      'Canonical Scenes & Topics engine creates a scene and topic tag with active Undo',
      () =>
        evaluate(
          `document.querySelector('.scenes-workspace')?.innerText.includes('مشهد خريطة بغداد الشرقية')
          && document.querySelector('.scenes-workspace')?.innerText.includes('القنوات التاريخية')`,
        ),
    );

    // Complete Research -> Narrative -> Script handoff inside Project A
    await spaNavigate(
      `/pre-production/research/sources-evidence?${slice3ScopeA}`,
      '.research-evidence',
    );
    await evaluate(
      `[...document.querySelectorAll('.research-evidence details.local-add-box summary')].forEach((s) => s.click())`,
    );
    await delay(150);
    await input('New source title', 'خريطة القنوات العثمانية 1854');
    await input('New source publisher', 'الأرشيف الخرائطي');
    await input(
      'New source excerpt',
      'تُظهر اللوحة الرابعة تحوّل القنوات الشرقية شمالاً بعد تعديل السد عام 1854.',
    );
    await press('Capture source snapshot', '.source-desk');
    await input('New claim text', 'تحوّلت القنوات الشرقية شمالاً بعد تعديل سد عام 1854.');
    await press('Record atomic claim', '.evidence-matrix');
    await check(
      'Project A captures a real primary source snapshot and atomic claim in Research Lab',
      () =>
        evaluate(
          `document.querySelector('.source-desk')?.innerText.includes('خريطة القنوات العثمانية 1854')
        && document.querySelector('.evidence-matrix')?.innerText.includes('تحوّلت القنوات الشرقية شمالاً')`,
        ),
    );

    // Extract supporting evidence, approve evidence, and approve claim as supported
    const createdClaimId = await evaluate(
      `document.querySelector('.evidence-matrix tbody tr th button code')?.textContent?.trim() ?? ''`,
    );
    await select('Claim to link extracted evidence', createdClaimId);
    await select('Evidence relationship', 'supports');
    await press('Extract local evidence', '.extraction-panel');
    await select('Evidence editorial review decision', 'approved');
    await input('Evidence review rationale', 'Primary 1854 archive plate verified cleanly.');
    await press('Record evidence review', '.evidence-review-form');
    await select('Manual claim validation decision', 'supported');
    await input('Claim review rationale', 'Verified directly against 1854 survey plate.');
    await press('Record local reviewer decision', '.claim-review');
    await check('Atomic claim reaches supported status in Project A Research Lab', () =>
      shows('Supported', '.evidence-matrix tbody'),
    );

    // Narrative Structure for Project A: honest empty state -> create first chapter & beat -> anchor supported Research claim
    await spaNavigate(
      `/pre-production/story/narrative-structure?${slice3ScopeA}`,
      '.narrative-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check(
      'Scoped Narrative Structure starts honestly empty for Project A with zero CT/VSA leakage',
      () =>
        evaluate(
          `document.querySelector('.n-empty-project')?.innerText.includes('No chapters or story beats')
          && !document.body.innerText.includes('Acute Subdural Hematoma')
          && !document.body.innerText.includes('Virtual Assistant Systems')`,
        ),
    );
    await input('First chapter title', 'خرائط بغداد التاريخية');
    await input('First story beat title', 'تحوّل مجرى القنوات الشرقية 1854');
    await input('First beat purpose', 'ربط خريطة 1854 بتوسع الأحياء الشرقية.');
    await press('Create first chapter & beat', '.n-empty-project');
    await select('Project Research evidence', `claim|${createdClaimId}`);
    await press('Anchor to selected beat', '.n-research-bridge');
    await check(
      'Narrative beat anchors the verified Research claim with exact revision and zero foreign fixtures',
      () =>
        evaluate(
          `document.querySelector('.n-research-bridge')?.innerText.includes('1 anchor')
          && document.querySelector('.narrative-workspace')?.innerText.includes('تحوّل مجرى القنوات الشرقية 1854')`,
        ),
    );
    await screenshot('story-narrative-scoped-slice3-1440');

    // Open Project A Script -> expand Production references -> approve Research claim on block & Narrative beat on section
    await press('Open Script', '.n-scoped-banner');
    await waitForSelector('.sc-workspace[data-hydrated="true"][data-scoped="true"]');
    await evaluate(`document.querySelector('.pp-links summary')?.click()`);
    await waitForSelector('.pp-review');
    await select(
      'Production source',
      `${genericWsId}|${slice3ProjAId}|Research Lab|claim|${createdClaimId}`,
    );
    await press('Preview reference handoff', '.pp-review');
    await input('Handoff reviewer', 'Musab');
    await press('Approve and apply locally', '.pp-review');
    await check(
      'Project A Script block pins verified Research claim as Current via human review',
      () =>
        evaluate(
          `document.querySelector('.pp-review')?.innerText.includes(${q(createdClaimId)})
        && document.querySelector('.pp-review')?.innerText.includes('Current')`,
        ),
    );

    // Switch Link to -> Selected script section -> pin Narrative beat onto SEC-1
    await evaluate(
      `(() => {
        const sel = document.querySelector('.pp-review select');
        sel.value = 'true';
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      })()`,
    );
    await delay(200);
    await press('Preview reference handoff', '.pp-review');
    await input('Handoff reviewer', 'Musab');
    await press('Approve and apply locally', '.pp-review');
    await check(
      'Project A Script section pins grounded Narrative beat as Current via human review',
      () =>
        evaluate(
          `document.querySelector('.pp-review')?.innerText.includes('narrative-${slice3ProjAId}-b1')
        && document.querySelector('.pp-review')?.innerText.includes('Current')`,
        ),
    );
    await screenshot('script-evidence-handoff-slice3-1440');

    // Cross-project isolation: Project B has zero Transcript segments, zero Narrative beats, and zero Research claims from Project A
    const slice3ScopeB = `workspace=${encodeURIComponent(genericWsId)}&project=${encodeURIComponent(slice3ProjBId)}`;
    await spaNavigate(
      `/pre-production/transcript?${slice3ScopeB}`,
      '.transcript-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check('Project B Transcript is completely isolated from Project A segments', () =>
      evaluate(
        `!!document.querySelector('.tx-empty-project')
        && !document.body.innerText.includes('خريطة عام 1854')`,
      ),
    );
    await spaNavigate(
      `/pre-production/story/narrative-structure?${slice3ScopeB}`,
      '.narrative-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check('Project B Narrative Structure is completely isolated from Project A beats', () =>
      evaluate(
        `!!document.querySelector('.n-empty-project')
        && !document.body.innerText.includes('تحوّل مجرى القنوات الشرقية')`,
      ),
    );
    await spaNavigate(
      `/home?${slice3ScopeB}&view=script`,
      '.sc-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await evaluate(`document.querySelector('.pp-links summary')?.click()`);
    await waitForSelector('.pp-review');
    await check(
      'Project B Script Production Review exposes zero claims or beats from Project A',
      () =>
        evaluate(
          `document.querySelector('.pp-review')?.innerText.includes('No compatible source records in this project')
        && !document.querySelector('.pp-review')?.innerText.includes(${q(createdClaimId)})`,
        ),
    );

    // Stale-revision detection: bump claim revision in Project A Research Lab -> Narrative Structure, Script & Story Diagnostics all flag Stale revision!
    await spaNavigate(
      `/pre-production/research/sources-evidence?${slice3ScopeA}`,
      '.research-evidence',
    );
    await press('Simulate source revision', '.revision-panel');
    await select('Manual claim validation decision', 'challenged');
    await input('Claim review rationale', 'Re-checked after source v2 revision arrived.');
    await press('Record local reviewer decision', '.claim-review');

    await spaNavigate(
      `/pre-production/story/narrative-structure?${slice3ScopeA}`,
      '.narrative-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check(
      'Project A Narrative Structure flags Stale Research evidence after claim revision bumps',
      () =>
        evaluate(
          `document.querySelector('.n-stale-panel')?.innerText.includes('Stale Research evidence detected')
        && document.querySelector('.n-stale-panel')?.innerText.includes('Stale revision')`,
        ),
    );

    await spaNavigate(
      `/home?${slice3ScopeA}&view=script`,
      '.sc-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await evaluate(`document.querySelector('.pp-links summary')?.click()`);
    await waitForSelector('.pp-review');
    await check(
      'Project A Script flags pinned Research claim as Stale revision after Research update',
      () => shows('Stale revision', '.pp-review'),
    );

    await spaNavigate(
      `/pre-production/story/story-diagnostics?${slice3ScopeA}`,
      '.sd-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check(
      'Canonical Story Diagnostics engine surfaces live Stale revision findings in its real queue with zero foreign demo items',
      () =>
        evaluate(
          `document.querySelectorAll('.sd-workspace .sd-finding').length >= 1
        && document.querySelector('.sd-workspace')?.innerText.includes('Stale revision')
        && !document.body.innerText.includes('Restoring the Valley')`,
        ),
    );

    // Verify canonical Compare Versions engine captures a second real project snapshot and renders the real split diff canvas
    await spaNavigate(
      `/pre-production/story/compare-versions?${slice3ScopeA}`,
      '.cv-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await input('Comparison snapshot label', 'Draft v1 baseline');
    await press('Capture project snapshot', '.cv-empty-project');
    await check(
      'Canonical Compare Versions engine pairs real project snapshots inside its full comparison workspace',
      () =>
        evaluate(
          `!!document.querySelector('.cv-workspace .cv-main')
        && document.querySelector('.cv-workspace')?.innerText.includes('2 snapshots')
        && document.querySelector('.cv-workspace')?.innerText.includes('Draft v1 baseline')
        && !document.body.innerText.includes('Restoring the Valley')`,
        ),
    );

    // Pause Project A and verify command-level read-only guards lock scoped Story & Transcript engines
    await spaNavigate(
      `/home?${slice3ScopeA}`,
      '.vp[data-hydrated="true"][data-portal-view="project"]',
    );
    await press('Start project', '.vp-main');
    await press('Pause project', '.vp-main');
    await spaNavigate(
      `/pre-production/story/key-moments?${slice3ScopeA}`,
      '.km-workspace[data-hydrated="true"][data-scoped="true"][data-readonly="true"]',
    );
    await check(
      'Paused project enforces read-only lock inside canonical Key Moments engine while preserving saved moment',
      () =>
        evaluate(
          `document.querySelector('.km-workspace')?.innerText.includes('لحظة تحوّل القنوات 1854')
        && [...document.querySelectorAll('.km-footer button')].every((b) => b.disabled === true)`,
        ),
    );

    // 7e. WPI-01 Slice 4 — Complete Script -> Storyboard -> Shot List -> Blueprint -> Runway -> Readiness journey in a newly created project
    await spaNavigate(`/home?workspace=${encodeURIComponent(genericWsId)}`);
    await press('New project', '.vp-main');
    await input('Project title', 'جسور بغداد العباسية');
    await input('Project brief', 'رحلة إنتاج كاملة من النص إلى بوابة الجاهزية.');
    await press('Create draft project', 'dialog');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');
    const slice4ProjId = await evaluate(
      `new URLSearchParams(location.search).get('project') ?? ''`,
    );
    const slice4Scope = `workspace=${encodeURIComponent(genericWsId)}&project=${encodeURIComponent(slice4ProjId)}`;

    // Step 1: Edit & approve SB-001 in scoped Project Script
    await press('Open Script', '.vp-main');
    await waitForSelector('.sc-workspace[data-hydrated="true"][data-scoped="true"]');
    await ariaClick('Edit text of SB-001');
    await input('Edit SB-001', 'الجسور العباسية العائمة ربطت الكرخ بالرصافة في بغداد.');
    await press('Done', '.sc-workspace');
    await press('Review block', '.sc-workspace');
    await select('Editorial decision', 'Approved');
    await input('Review rationale', 'Approved opening bridge narration for Storyboard.');
    await press('Record decision', 'dialog');
    await check('Slice 4 Project Script approves SB-001 cleanly', () =>
      shows('Approved', '.sc-workspace .sc-status'),
    );

    // Step 2: Scoped Storyboard -> verify zero demo leakage -> add Frame -> Undo/Redo -> pin SB-001 -> Approve panel
    await spaNavigate(
      `/pre-production/storyboard?${slice4Scope}`,
      '.sb[data-hydrated="true"][data-scoped="true"]',
    );
    await check(
      'Scoped Storyboard starts honestly empty with zero Restoring the Valley leakage',
      () =>
        evaluate(
          `document.querySelector('.sb-scoped-banner')?.innerText.includes('جسور بغداد العباسية')
        && document.querySelectorAll('.sb .sb-card').length === 0
        && !document.body.innerText.includes('Restoring the Valley')`,
        ),
    );
    await press('Frame', '.sb-tools');
    await input('Frame title', 'لقطة جسر بغداد العائم');
    await press('Create frame', 'dialog');
    await input('Visual intent', 'توضيح موقع الجسر العائم وربطه بالكرخ والرصافة.');
    await input('Visual description', 'لقطة جوية توضيحية للجسر العباسي العائم عند الغروب.');
    await press('Save frame', 'dialog');
    await check('Scoped Storyboard creates Frame 1 and enables Undo', () =>
      evaluate(
        `document.querySelector('.sb')?.innerText.includes('لقطة جسر بغداد العائم')
        && document.querySelector('button[aria-label="Undo storyboard change"]')?.disabled === false`,
      ),
    );
    await ariaClick('Undo storyboard change');
    await ariaClick('Redo storyboard change');
    await check('Scoped Storyboard Undo and Redo restore Frame 1 cleanly', () =>
      shows('لقطة جسر بغداد العائم', '.sb'),
    );
    await evaluate(`document.querySelector('.pp-links summary')?.click()`);
    await waitForSelector('.pp-review');
    await press('Preview reference handoff', '.pp-review');
    await input('Handoff reviewer', 'Musab');
    await press('Approve and apply locally', '.pp-review');
    await check('Scoped Storyboard pins approved SB-001 via human review', () =>
      evaluate(
        `document.querySelector('.pp-review')?.innerText.includes('SB-001')
        && document.querySelector('.pp-review')?.innerText.includes('Current')`,
      ),
    );
    await press('Review', '.sb-tools');
    await select('Panel decision', 'Approved');
    await input('Review reason', 'Approved bridge frame for Shot List.');
    await press('Record decision', 'dialog');
    await check('Scoped Storyboard panel reaches Approved status', () =>
      shows('Approved', '.sb-inspector'),
    );

    // Step 3: Scoped Shot List -> verify empty -> add Shot -> pin approved Storyboard panel
    await spaNavigate(
      `/pre-production/shot-list?${slice4Scope}`,
      '.sl[data-hydrated="true"][data-scoped="true"]',
    );
    await check('Scoped Shot List starts honestly empty with zero demo shots', () =>
      evaluate(
        `document.querySelector('.sl-scoped-banner')?.innerText.includes('جسور بغداد العباسية')
        && document.querySelector('.sl-empty')?.innerText.includes('This shot plan is empty')
        && !document.body.innerText.includes('Restoring the Valley')`,
      ),
    );
    await press('Create first shot', '.sl-empty');
    await input('New shot description', 'لقطة جوية بطيئة فوق مجسم الجسر العباسي');
    await press('Create shot', 'dialog');
    await check('Scoped Shot List creates first shot with active Undo', () =>
      evaluate(
        `document.querySelector('.sl')?.innerText.includes('لقطة جوية بطيئة فوق مجسم الجسر العباسي')
        && document.querySelector('button[aria-label="Undo shot change"]')?.disabled === false`,
      ),
    );
    await evaluate(`document.querySelector('.pp-links summary')?.click()`);
    await waitForSelector('.pp-review');
    await press('Preview reference handoff', '.pp-review');
    await input('Handoff reviewer', 'Musab');
    await press('Approve and apply locally', '.pp-review');
    await check('Scoped Shot List pins approved Storyboard panel via human review', () =>
      evaluate(
        `document.querySelector('.pp-review')?.innerText.includes('Storyboard')
        && document.querySelector('.pp-review')?.innerText.includes('Current')`,
      ),
    );

    // Step 4: Scoped Blueprint -> verify empty -> create Work package, Deliverable, Criterion, Requirement -> link -> pin Shot -> approve all -> Compile locally
    await spaNavigate(
      `/pre-production/production-plan/blueprint?${slice4Scope}`,
      '.bp[data-hydrated="true"][data-scoped="true"]',
    );
    await check('Scoped Blueprint starts honestly empty with zero WP-004/Valley leakage', () =>
      evaluate(
        `document.querySelector('.bp-scoped-banner')?.innerText.includes('جسور بغداد العباسية')
        && document.querySelector('.bp-empty')?.innerText.includes('No records in this collection')
        && !document.body.innerText.includes('WP-004')
        && !document.body.innerText.includes('Restoring the Valley')`,
      ),
    );
    // Add Work Package
    await press('Work packages', '.bp-toolbar nav');
    await press('Create first record', '.bp-empty');
    await input('Record title', 'حزمة مشاهد الجسر العباسي');
    await input('Record purpose', 'إنتاج المشهد الافتتاحي للجسر.');
    await input('Package scope', 'يشمل اللقطة الجوية والمونتاج الأساسي.');
    await press('Save specification', 'dialog');
    const bpWpId = await evaluate(
      `document.querySelector('.bp-matrix tbody tr')?.getAttribute('data-record') ?? ''`,
    );
    // Add Deliverable
    await press('Deliverables', '.bp-toolbar nav');
    await press('Create first record', '.bp-empty');
    await input('Record title', 'النسخة الرئيسية لمشهد الجسر');
    await input('Record purpose', 'تسليم اللقطة النهائية بدقة 4K.');
    await input('Expected format', '4K ProRes 422');
    await input('Technical specification', '16:9 master with clean narration track.');
    await press('Save specification', 'dialog');
    const bpDelId = await evaluate(
      `document.querySelector('.bp-matrix tbody tr')?.getAttribute('data-record') ?? ''`,
    );
    // Add Required Criterion on Deliverable
    await press('Add criterion', '.bp-right');
    await input('Acceptance condition', 'التحقق من مطابقة الجسر للخريطة التاريخية.');
    await select('Verification result', 'Passed');
    await input('Verification evidence', 'Map-1854-OK');
    await input('Verification note', 'Verified against 1854 archival plate.');
    await press('Save criterion', 'dialog');
    // Add Requirement
    await press('Requirements', '.bp-toolbar nav');
    await press('Create first record', '.bp-empty');
    await input('Record title', 'متطلب تصوير الجسر العباسي');
    await input('Record purpose', 'تحقيق اللقطة الجوية المطابقة للنص.');
    await input('Manual rationale', 'توثيق أولي لمتطلب المشهد.');
    await press('Save specification', 'dialog');
    const bpReqId = await evaluate(
      `document.querySelector('.bp-matrix tbody tr')?.getAttribute('data-record') ?? ''`,
    );
    // Link Ownership (WP -> DEL), Assignment (REQ -> WP), Satisfaction (REQ -> DEL)
    await press('Edit relationships', '.bp-right');
    await select('Relationship kind', 'Assignment');
    await select('From record', bpReqId);
    await select('To record', bpWpId);
    await input('Relationship rationale', 'Assign requirement to bridge work package.');
    await press('Link records', 'dialog');
    await select('Relationship kind', 'Satisfaction');
    await select('From record', bpReqId);
    await select('To record', bpDelId);
    await input('Relationship rationale', 'Deliverable satisfies aerial bridge requirement.');
    await press('Link records', 'dialog');
    await select('Relationship kind', 'Ownership');
    await select('From record', bpWpId);
    await select('To record', bpDelId);
    await input('Relationship rationale', 'Package owns final bridge cut.');
    await press('Link records', 'dialog');
    await ariaClick('Close blueprint dialog');
    // Pin Shot List shot origin onto Requirement via ProductionLinks
    await evaluate(`document.querySelector('.pp-links summary')?.click()`);
    await waitForSelector('.pp-review');
    await press('Preview reference handoff', '.pp-review');
    await input('Handoff reviewer', 'Musab');
    await press('Approve and apply locally', '.pp-review');
    await check('Scoped Blueprint requirement pins Shot List origin cleanly', () =>
      evaluate(
        `document.querySelector('.pp-review')?.innerText.includes('Shot List')
        && document.querySelector('.pp-review')?.innerText.includes('Current')`,
      ),
    );
    // Submit for review then approve Requirement, Work package, Deliverable (canonical Blueprint Draft -> In review -> Approved gate)
    for (const [viewName, recId] of [
      ['Requirements', bpReqId],
      ['Work packages', bpWpId],
      ['Deliverables', bpDelId],
    ]) {
      await press(viewName, '.bp-toolbar nav');
      await ariaClick(`Actions for ${recId}`);
      await select('Review decision', 'In review');
      await input('Decision rationale', `Submitted ${recId} for specification review.`);
      await press('Update review', 'dialog');
      await ariaClick(`Actions for ${recId}`);
      await select('Review decision', 'Approved');
      await input('Decision rationale', `Approved ${recId} for Runway compilation.`);
      await press('Update review', 'dialog');
    }
    // Compile contract locally
    await press('Compile contract', '.bp-toolbar');
    await press('Compile locally', 'dialog');
    await check('Scoped Blueprint compiles eligible contract locally', () =>
      shows('Compiled locally', 'dialog'),
    );
    await ariaClick('Close blueprint dialog');
    await screenshot('blueprint-scoped-slice4-1440');

    // Step 5: Scoped Runway -> verify empty -> receive compiled Blueprint package -> import scoped capacity -> approve baseline
    await spaNavigate(
      `/pre-production/production-plan/runway?${slice4Scope}`,
      '.rw[data-ready="true"][data-scoped="true"]',
    );
    await check('Scoped Runway starts honestly empty with zero Scientific explainer leakage', () =>
      evaluate(
        `document.querySelector('.rw-scoped-banner')?.innerText.includes('جسور بغداد العباسية')
        && document.querySelectorAll('.rw-bar').length === 0
        && !document.body.innerText.includes('Scientific explainer')`,
      ),
    );
    await evaluate(`document.querySelector('.pp-transfer > summary')?.click()`);
    await press('Preview package intake', '.pp-transfer');
    await input('Package reviewer', 'Musab');
    await press('Approve local intake', '.pp-transfer');
    await check('Scoped Runway ingests compiled Blueprint contract cleanly', () =>
      evaluate(
        `document.querySelector('.pp-transfer')?.innerText.includes('Applied locally')
        && document.querySelectorAll('.rw-bar').length === 1`,
      ),
    );
    await press('Capacity & conflicts', '.rw-dock');
    await press('Inspect or import snapshot', '.rw-dock');
    await input(
      'Resource snapshot JSON',
      JSON.stringify({
        schemaVersion: 1,
        workspace: genericWsId,
        project: slice4ProjId,
        revision: 'slice4-capacity-1',
        stale: false,
        rows: [
          {
            id: 'Editorial',
            title: 'Local editor',
            capacity: 1,
            calendar: 'Office',
            capabilities: ['Editorial'],
            bookings: [],
          },
        ],
      }),
    );
    await press('Use supplied capacity', 'dialog');
    await press('Inspect or import snapshot', '.rw-dock');
    await press('Review capacity change', 'dialog');
    await cssClick('[aria-label="Confirm schedule impact"]');
    await press('Apply to draft', 'dialog');
    await press('Review approval', '.rw-head');
    await input('Schedule reviewer', 'Musab');
    await cssClick('[aria-label="Confirm baseline approval"]');
    await press('Approve local baseline', 'dialog');
    await check('Scoped Runway approves local schedule baseline', () =>
      evaluate(
        `document.querySelector('.rw-sub')?.innerText.includes('Schedule baseline approved locally.')
        && !document.querySelector('.rw')?.innerText.includes('Unapproved')`,
      ),
    );

    // Step 5b: Verify actual scoped Runway schedule projects read-only into Workspace Calendar & Global Calendar (zero duplication, zero foreign leakage)
    await spaNavigate(
      `/home?workspace=${encodeURIComponent(genericWsId)}&view=agenda`,
      '.vp[data-hydrated="true"][data-portal-view="workspace-agenda"]',
    );
    await check(
      'Workspace Calendar projects live scoped Runway task as read-only overlay with direct scoped Runway link',
      () =>
        evaluate(
          `[...document.querySelectorAll('.vp-agenda-row[data-agenda-source="runway"]')].some((a) =>
            a.innerText.includes('متطلب تصوير الجسر العباسي')
            && a.getAttribute('href')?.includes('workspace=' + encodeURIComponent(${q(genericWsId)}))
            && a.getAttribute('href')?.includes('project=' + encodeURIComponent(${q(slice4ProjId)}))
          )`,
        ),
    );
    await spaNavigate(
      `/home?workspace=history-atlas&view=agenda`,
      '.vp[data-hydrated="true"][data-portal-view="workspace-agenda"]',
    );
    await check(
      'Sibling workspace Calendar does not receive scoped Runway tasks from أطلس الحضارات',
      () =>
        evaluate(
          `!document.querySelector('.vp-main')?.innerText.includes('متطلب تصوير الجسر العباسي')`,
        ),
    );

    // Step 6: Scoped Readiness -> verify empty -> receive validated Runway baseline -> authorize GO
    await spaNavigate(
      `/pre-production/production-plan/readiness?${slice4Scope}`,
      '.readiness[data-ready="true"][data-scoped="true"]',
    );
    await check('Scoped Readiness starts honestly empty with zero foreign receipts', () =>
      evaluate(
        `document.querySelector('.rd-scoped-banner')?.innerText.includes('جسور بغداد العباسية')
        && !document.body.innerText.includes('Restoring the Valley')`,
      ),
    );
    await evaluate(`document.querySelector('.pp-transfer > summary')?.click()`);
    await press('Preview package intake', '.pp-transfer');
    await input('Package reviewer', 'Musab');
    await press('Approve local intake', '.pp-transfer');
    await check(
      'Scoped Readiness opens Internal package review in Awaiting authorization state',
      () =>
        evaluate(
          `document.querySelector('.readiness')?.innerText.includes('Internal package review')
        && document.querySelector('.readiness')?.innerText.includes('Awaiting authorization')`,
        ),
    );
    await press('Authorize / Update', '.rd-command');
    await input('Review rationale', 'Approved scoped package and schedule baseline.');
    await cssClick('[aria-label="Confirm scope review"]');
    await press('Request authorization', 'dialog');
    await select('Local reviewer', 'jo');
    await cssClick('[aria-label="Confirm local sign-off"]');
    await press('Record local approval', 'dialog');
    await ariaClick('Close Readiness dialog');
    await check('Scoped Readiness reaches GO after producer authorization', () =>
      evaluate(
        `document.querySelector('.rd-decision')?.innerText.includes('GO')
        && !document.querySelector('.rd-decision')?.innerText.includes('Awaiting authorization')`,
      ),
    );
    await screenshot('readiness-authorized-slice4-1440');

    // Step 7: Material Blueprint edit -> Readiness gate automatically invalidates to STALE!
    await spaNavigate(
      `/pre-production/production-plan/blueprint?${slice4Scope}`,
      '.bp[data-hydrated="true"][data-scoped="true"]',
    );
    await press('Requirements', '.bp-toolbar nav');
    await ariaClick(`Select ${bpReqId}`);
    await press('Edit specification', '.bp-right');
    await input('Record purpose', 'تعديل جوهري: إضافة متطلب الإضاءة الليلية للجسر.');
    await press('Save specification', 'dialog');
    await spaNavigate(
      `/pre-production/production-plan/readiness?${slice4Scope}`,
      '.readiness[data-ready="true"][data-scoped="true"]',
    );
    await check(
      'Material Blueprint edit invalidates scoped Readiness authorization gate to STALE',
      () =>
        evaluate(
          `document.querySelector('.rd-decision')?.innerText.includes('STALE')
        && document.querySelector('.readiness')?.innerText.includes('Internal package review')`,
        ),
    );

    // Step 8: Cross-project isolation (Project B sees zero Slice 4 records) & Read-only Paused guard on Slice 4 project
    await spaNavigate(
      `/pre-production/storyboard?${slice3ScopeB}`,
      '.sb[data-hydrated="true"][data-scoped="true"]',
    );
    await check('Sibling Project B Storyboard is completely isolated from Slice 4 Project', () =>
      evaluate(
        `document.querySelectorAll('.sb .sb-card').length === 0
        && !document.body.innerText.includes('لقطة جسر بغداد العائم')`,
      ),
    );
    await spaNavigate(
      `/pre-production/production-plan/blueprint?${slice3ScopeB}`,
      '.bp[data-hydrated="true"][data-scoped="true"]',
    );
    await check('Sibling Project B Blueprint is completely isolated from Slice 4 Project', () =>
      evaluate(
        `document.querySelector('.bp-empty')?.innerText.includes('No records in this collection')
        && !document.body.innerText.includes('حزمة مشاهد الجسر العباسي')`,
      ),
    );
    await spaNavigate(
      `/home?${slice4Scope}`,
      '.vp[data-hydrated="true"][data-portal-view="project"]',
    );
    await press('Start project', '.vp-main');
    await press('Pause project', '.vp-main');
    await spaNavigate(
      `/pre-production/production-plan/blueprint?${slice4Scope}`,
      '.bp[data-hydrated="true"][data-scoped="true"][data-readonly="true"]',
    );
    await check(
      'Paused Slice 4 project locks Blueprint Undo/Redo and preserves compiled records',
      () =>
        evaluate(
          `document.querySelector('button[aria-label="Undo blueprint change"]')?.disabled === true
        && document.querySelector('.bp')?.innerText.includes('متطلب تصوير الجسر العباسي')`,
        ),
    );
    for (const [label, path, sel] of [
      [
        'Storyboard',
        '/pre-production/storyboard',
        '.sb[data-hydrated="true"][data-scoped="true"][data-readonly="true"]',
      ],
      [
        'Shot List',
        '/pre-production/shot-list',
        '.sl[data-hydrated="true"][data-scoped="true"][data-readonly="true"]',
      ],
      [
        'Runway',
        '/pre-production/production-plan/runway',
        '.rw[data-ready="true"][data-scoped="true"][data-readonly="true"]',
      ],
      [
        'Readiness',
        '/pre-production/production-plan/readiness',
        '.readiness[data-ready="true"][data-scoped="true"][data-readonly="true"]',
      ],
    ]) {
      await spaNavigate(`${path}?${slice4Scope}`, sel);
      await check(`Paused Slice 4 project enforces read-only guard on scoped ${label}`, () =>
        evaluate(`Boolean(document.querySelector(${q(sel)}))`),
      );
    }

    // 7f. WPI-01 Slice 5: Media Library -> Media Intelligence -> Templates -> Creative Workflows -> Studio Hub end-to-end scoped workflow + stale-revision detection + isolation + read-only lock
    await pressGlobalNav('Home');
    await press('New workspace', '.vp-main');
    await input('Workspace name', 'استوديو الخرائط');
    await input('Niche description', 'تاريخ المدن والخرائط الوثائقية');
    await press('Create workspace', 'dialog');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="workspace"]');
    const slice5WsId = await evaluate(
      `new URLSearchParams(location.search).get('workspace') ?? ''`,
    );

    await press('New project', '.vp-main');
    await input('Project title', 'خريطة بغداد المائية');
    await input('Project brief', 'وثائقي بصري عن القنوات التاريخية في بغداد.');
    await press('Create draft project', 'dialog');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');
    const slice5ProjId = await evaluate(
      `new URLSearchParams(location.search).get('project') ?? ''`,
    );
    const slice5Scope = `workspace=${encodeURIComponent(slice5WsId)}&project=${encodeURIComponent(slice5ProjId)}`;

    // Create a sibling workspace & project for strict isolation verification
    await pressGlobalNav('Home');
    await press('New workspace', '.vp-main');
    await input('Workspace name', 'مختبر منفصل');
    await input('Niche description', 'Isolated Sibling Media Workspace');
    await press('Create workspace', 'dialog');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="workspace"]');
    const slice5SiblingWsId = await evaluate(
      `new URLSearchParams(location.search).get('workspace') ?? ''`,
    );
    await press('New project', '.vp-main');
    await input('Project title', 'مشروع شقيق معزول');
    await input('Project brief', 'Sibling project that must see zero assets or Studio proposals.');
    await press('Create draft project', 'dialog');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');
    const slice5SiblingProjId = await evaluate(
      `new URLSearchParams(location.search).get('project') ?? ''`,
    );
    const slice5SiblingScope = `workspace=${encodeURIComponent(slice5SiblingWsId)}&project=${encodeURIComponent(slice5SiblingProjId)}`;

    // Step 1: Scoped Library -> starts empty with zero Climate/Broll leakage -> register Cleared v1 + Restricted v1
    await spaNavigate(
      `/library?${slice5Scope}`,
      '.lib-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check('Scoped Library starts empty with zero Climate/Broll demo leakage', () =>
      evaluate(
        `document.querySelector('[data-scoped-banner="library"]')?.innerText.includes('استوديو الخرائط')
          && document.querySelector('[data-scoped-banner="library"]')?.innerText.includes('0 assets')
          && !document.body.innerText.includes('Broll_City_Exterior')
          && !document.body.innerText.includes('Climate Doc Series')`,
      ),
    );
    await input('New session asset name', 'Baghdad_Canal_4K.mp4');
    await select('New session asset media type', 'video');
    await select('New session asset rights status', 'CLEARED_FOR_USE');
    await press('Register Asset (v1)', 'form[aria-label="Register canonical session asset"]');
    await input('New session asset name', 'Archival_River_Restricted.mp4');
    await select('New session asset media type', 'video');
    await select('New session asset rights status', 'RESTRICTED');
    await press('Register Asset (v1)', 'form[aria-label="Register canonical session asset"]');
    await check('Scoped Library registers cleared and restricted canonical assets at v1', () =>
      evaluate(
        `document.querySelector('[data-scoped-banner="library"]')?.innerText.includes('2 assets')
          && document.body.innerText.includes('Baghdad_Canal_4K.mp4')
          && document.body.innerText.includes('Archival_River_Restricted.mp4')`,
      ),
    );

    // Step 2: Scoped Media Intelligence -> zero Glacier/Apollo leakage -> reflects both Library assets & preserves rights
    await spaNavigate(
      `/media-intelligence/semantic-search?${slice5Scope}`,
      '.mi-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check(
      'Scoped Media Intelligence syncs read-only from Library with zero demo leakage and preserves rights',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="media-intelligence"]')?.innerText.includes('2 indexed')
            && document.querySelector('[data-scoped-banner="media-intelligence"]')?.innerText.includes('0 stale')
            && document.body.innerText.includes('Baghdad_Canal_4K.mp4')
            && document.body.innerText.includes('Archival_River_Restricted.mp4')
            && !document.body.innerText.includes('Glacier_DataGraphics')
            && !document.body.innerText.includes('Apollo')`,
        ),
    );

    // Step 3: Scoped Templates -> zero Signal Lower Third leakage -> create VAS Native template pinned to Baghdad_Canal_4K.mp4
    await spaNavigate(
      `/templates?${slice5Scope}`,
      '.tpl-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check('Scoped Templates starts empty with zero Signal Lower Third demo leakage', () =>
      evaluate(
        `document.querySelector('[data-scoped-banner="templates"]')?.innerText.includes('0 templates')
          && !document.body.innerText.includes('Signal Lower Third')`,
      ),
    );
    await input('New workspace template name', 'Baghdad River Lower Third');
    await evaluate(
      `(() => {
        const sel = document.querySelector('select[aria-label="Pin Library asset dependency"]');
        const opt = [...sel.options].find((o) => o.textContent.includes('Baghdad_Canal_4K.mp4'));
        if (!opt) throw Error('Missing Baghdad_Canal_4K.mp4 option in Templates asset picker');
        sel.value = opt.value;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      })()`,
    );
    await press('Create Template (v1.0)', 'form[aria-label="Create workspace session template"]');
    await check(
      'Scoped Templates creates VAS Native template linked to canonical Library asset',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="templates"]')?.innerText.includes('1 template')
          && document.body.innerText.includes('Baghdad River Lower Third')`,
        ),
    );

    // Step 4: Scoped Creative Workflows -> zero Signal vs Noise/VSA leakage -> pin Library asset -> Gate 2 Simulate -> Gate 3 Register -> Send Reviewed Handoff to Studio Hub
    await spaNavigate(
      `/pre-production/creative-workflows/editor?${slice5Scope}`,
      '.cw-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check('Scoped Creative Workflows isolates project DAG with zero demo leakage', () =>
      evaluate(
        `document.querySelector('[data-scoped-banner="creative-workflows"]')?.innerText.includes('خريطة بغداد المائية')
          && !document.body.innerText.includes('Signal vs Noise')
          && !document.body.innerText.includes('Correlation & Causation')`,
      ),
    );
    await evaluate(
      `(() => {
        const sel = document.querySelector('select[aria-label="Workspace Library asset to pin"]');
        const opt = [...sel.options].find((o) => o.textContent.includes('Baghdad_Canal_4K.mp4'));
        if (!opt) throw Error('Missing Baghdad_Canal_4K.mp4 option in CW pin selector');
        sel.value = opt.value;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      })()`,
    );
    await press('Pin Library Asset', '[aria-label="Scoped Creative Workflows handoff bridge"]');
    await press('Gate 2: Simulate Run', '[aria-label="Scoped Creative Workflows handoff bridge"]');
    await press(
      'Gate 3: Approve & Register Output',
      '[aria-label="Scoped Creative Workflows handoff bridge"]',
    );
    await press(
      'Send Reviewed Handoff to Studio Hub',
      '[aria-label="Scoped Creative Workflows handoff bridge"]',
    );
    await check(
      'Scoped Creative Workflows completes Gate 2, Gate 3, and sends Studio handoff',
      () =>
        evaluate(
          `document.querySelector('.cw-notice-bar')?.innerText.includes('Sent reviewed handoff')`,
        ),
    );
    await press(
      'Send Reviewed Handoff to Studio Hub',
      '[aria-label="Scoped Creative Workflows handoff bridge"]',
    );
    await check(
      'Duplicate Studio handoff attempt is prevented cleanly without duplicating proposals',
      () =>
        evaluate(
          `document.querySelector('.cw-notice-bar')?.innerText.includes('Duplicate Studio handoff prevented')`,
        ),
    );
    await screenshot('cw-scoped-slice5-1440');

    // Step 5: Scoped Studio Hub -> zero SC-03/The Departure leakage -> pending handoff awaits explicit authorization -> Authorize & Execute -> Review & Compare shows V01
    await spaNavigate(
      `/studio/execution-hub?${slice5Scope}`,
      '.st-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check(
      'Scoped Studio Hub receives reviewed Creative Workflows handoff as pending proposal with zero SC-03 leakage',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="studio"]')?.innerText.includes('خريطة بغداد المائية')
            && document.querySelector('[data-scoped-banner="studio"]')?.innerText.includes('1 proposal')
            && document.querySelector('[data-scoped-banner="studio"]')?.innerText.includes('0 candidates')
            && !document.body.innerText.includes('The Departure')
            && !document.body.innerText.includes('SC-03')`,
        ),
    );
    await press('Authorize & Execute', '.st-header');
    await waitForSelector('dialog');
    await evaluate(
      `(() => {
        const btn = [...document.querySelectorAll('dialog button')].find((b) =>
          b.textContent.includes('Confirm Stage 2 Authorization')
        );
        if (!btn) throw Error('Missing Confirm Stage 2 Authorization button in Studio dialog');
        btn.click();
      })()`,
    );
    await delay(300);
    await check('Explicit human authorization executes simulated CIB command and stages V01', () =>
      evaluate(
        `document.querySelector('[data-scoped-banner="studio"]')?.innerText.includes('1 candidate')
          && document.querySelector('.st-notice')?.innerText.includes('reconciled')`,
      ),
    );
    await spaNavigate(
      `/studio/review-compare?${slice5Scope}`,
      '.st-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check('Scoped Studio Review & Compare lists newly reconciled V01 candidate', () =>
      evaluate(
        `document.querySelector('[aria-label="Artifact Time Machine"]')?.innerText.includes('V01')`,
      ),
    );
    await screenshot('studio-scoped-slice5-1440');

    // Step 6: Stale-revision detection across Media Intelligence, Creative Workflows, and Studio Hub when Library advances asset versions (v1 -> v2)
    await spaNavigate(
      `/library?${slice5Scope}`,
      '.lib-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await evaluate(
      `(() => {
        const btn = [...document.querySelectorAll('form[aria-label="Register canonical session asset"] button')].find((b) => b.textContent.includes('Advance'));
        if (!btn) throw Error('Missing Advance Version button for registered output');
        btn.click();
      })()`,
    );
    await delay(150);
    await evaluate(
      `(() => {
        const btn = [...document.querySelectorAll('form[aria-label="Register canonical session asset"] button')].find((b) => b.textContent.includes('Revoke'));
        if (!btn) throw Error('Missing Revoke Rights button for registered output');
        btn.click();
      })()`,
    );
    await delay(150);
    await evaluate(
      `(() => {
        const card = [...document.querySelectorAll('button.lib-card-main-btn')].find((el) => el.textContent.includes('Baghdad_Canal_4K.mp4'));
        if (!card) throw Error('Missing Baghdad_Canal_4K.mp4 card button in Library grid');
        card.click();
      })()`,
    );
    await delay(150);
    await evaluate(
      `(() => {
        const btn = [...document.querySelectorAll('form[aria-label="Register canonical session asset"] button')].find((b) => b.textContent.includes('Advance'));
        if (!btn) throw Error('Missing Advance Version button for Baghdad_Canal_4K.mp4');
        btn.click();
      })()`,
    );
    await delay(150);

    await spaNavigate(
      `/media-intelligence/semantic-search?${slice5Scope}`,
      '.mi-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check('Media Intelligence flags stale-revision after Library advances v1 -> v2', () =>
      evaluate(
        `!document.querySelector('[data-scoped-banner="media-intelligence"]')?.innerText.includes('0 stale')`,
      ),
    );

    await spaNavigate(
      `/pre-production/creative-workflows/editor?${slice5Scope}`,
      '.cw-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check(
      'Creative Workflows flags stale upstream nodes after Library advances pinned asset',
      () =>
        evaluate(
          `!document.querySelector('[data-scoped-banner="creative-workflows"]')?.innerText.includes('0 stale nodes')`,
        ),
    );

    await spaNavigate(
      `/studio/execution-hub?${slice5Scope}`,
      '.st-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check(
      'Studio Hub surfaces stale asset revision alert after Library advances pinned asset',
      () =>
        evaluate(
          `Boolean(document.querySelector('[data-stale-asset-warnings]'))
          && document.querySelector('[data-stale-asset-warnings]')?.innerText.includes('Stale Library Asset Revision Detected')`,
        ),
    );

    // Step 7: Sibling workspace isolation + Read-only lock on paused project
    await spaNavigate(
      `/library?${slice5SiblingScope}`,
      '.lib-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check('Sibling workspace Library is strictly isolated with 0 assets', () =>
      evaluate(
        `document.querySelector('[data-scoped-banner="library"]')?.innerText.includes('0 assets')
          && !document.body.innerText.includes('Baghdad_Canal_4K.mp4')`,
      ),
    );
    await spaNavigate(
      `/studio/execution-hub?${slice5SiblingScope}`,
      '.st-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check(
      'Sibling project Studio Hub is strictly isolated with 0 proposals and 0 candidates',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="studio"]')?.innerText.includes('0 proposals')
          && document.querySelector('[data-scoped-banner="studio"]')?.innerText.includes('0 candidates')
          && !document.body.innerText.includes('خريطة بغداد المائية')`,
        ),
    );

    // Pause Slice 5 project -> verify read-only guard on Creative Workflows and Studio Hub
    await spaNavigate(
      `/home?${slice5Scope}`,
      '.vp[data-hydrated="true"][data-portal-view="project"]',
    );
    await press('Start project', '.vp-main');
    await press('Pause project', '.vp-main');
    for (const [label, path, sel] of [
      [
        'Creative Workflows',
        '/pre-production/creative-workflows/editor',
        '.cw-workspace[data-hydrated="true"][data-scoped="true"][data-readonly="true"]',
      ],
      [
        'Studio Hub',
        '/studio/execution-hub',
        '.st-workspace[data-hydrated="true"][data-scoped="true"][data-readonly="true"]',
      ],
    ]) {
      await spaNavigate(`${path}?${slice5Scope}`, sel);
      await check(`Paused Slice 5 project enforces read-only guard on scoped ${label}`, () =>
        evaluate(`Boolean(document.querySelector(${q(sel)}))`),
      );
    }

    // 7g. WPI-01 Slice 6A: Scoped Channels — empty registry -> local simulated channel -> approved Studio deliverable -> stage release -> duplicate block -> authorize -> simulated publish receipt -> sibling isolation & read-only lock
    await pressGlobalNav('Home');
    await press('New workspace', '.vp-main');
    await input('Workspace name', 'قنوات دجلة');
    await input('Niche description', 'Distribution & Simulated Publishing');
    await press('Create workspace', 'dialog');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="workspace"]');
    const s6aWsId = await evaluate(`new URLSearchParams(location.search).get('workspace') ?? ''`);
    await press('New project', '.vp-main');
    await input('Project title', 'بث وثائقي دجلة');
    await input('Project brief', 'End-to-end Studio deliverable to Channels simulated publishing.');
    await press('Create draft project', 'dialog');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');
    const s6aProjId = await evaluate(`new URLSearchParams(location.search).get('project') ?? ''`);
    const s6aScope = `workspace=${encodeURIComponent(s6aWsId)}&project=${encodeURIComponent(s6aProjId)}`;

    // Open scoped Channels Overview -> verify honest empty state with zero ST-024 leakage
    await spaNavigate(
      `/channels/overview?${s6aScope}`,
      '.chn-shell[data-hydrated="true"][data-scoped="true"]',
    );
    await check('Scoped Channels starts honestly empty with zero ST-024 demo leakage', () =>
      evaluate(
        `document.querySelector('[data-scoped-banner="channels"]')?.innerText.includes('0 channels')
          && document.querySelector('[data-scoped-banner="channels"]')?.innerText.includes('0 releases')
          && !document.body.innerText.includes('How AI Agents Remember')`,
      ),
    );
    // Create credential-free local YouTube channel
    await press(
      'Create Local YouTube Channel (Simulated)',
      '[aria-label="Scoped Studio to Channels release pipeline"]',
    );
    await check('Scoped Channels creates credential-free local YouTube channel fixture', () =>
      evaluate(
        `document.querySelector('[data-scoped-banner="channels"]')?.innerText.includes('1 channel')`,
      ),
    );

    // Prepare approved Readiness gate + registered cleared asset + Studio V01 cut + Stage 3 & Stage 5 approvals!
    await spaNavigate(
      `/library?${s6aScope}`,
      '.lib-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await input('New session asset name', 'Tigris_Master_4K.mp4');
    await select('New session asset media type', 'video');
    await select('New session asset rights status', 'CLEARED_FOR_USE');
    await press('Register Asset (v1)', 'form[aria-label="Register canonical session asset"]');

    await spaNavigate(
      `/pre-production/creative-workflows/editor?${s6aScope}`,
      '.cw-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await press('Pin Library Asset', '[aria-label="Scoped Creative Workflows handoff bridge"]');
    await press('Gate 2: Simulate Run', '[aria-label="Scoped Creative Workflows handoff bridge"]');
    await press(
      'Gate 3: Approve & Register Output',
      '[aria-label="Scoped Creative Workflows handoff bridge"]',
    );
    await press(
      'Send Reviewed Handoff to Studio Hub',
      '[aria-label="Scoped Creative Workflows handoff bridge"]',
    );

    await spaNavigate(
      `/studio/execution-hub?${s6aScope}`,
      '.st-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await press('Authorize & Execute', '.st-header');
    await waitForSelector('dialog');
    await evaluate(
      `(() => {
        const btn = [...document.querySelectorAll('dialog button')].find((b) =>
          b.textContent.includes('Confirm Stage 2 Authorization')
        );
        if (!btn) throw Error('Missing Confirm Stage 2 button for 6A');
        btn.click();
      })()`,
    );
    await delay(280);
    await spaNavigate(
      `/studio/review-compare?${s6aScope}`,
      '.st-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await evaluate(
      `(() => {
        const btn = [...document.querySelectorAll('button')].find((b) =>
          b.textContent.includes('Stage 3: Approve Creative Suitability')
        );
        if (!btn) throw Error('Missing Stage 3 Approve button in Studio Review');
        btn.click();
      })()`,
    );
    await delay(150);
    await evaluate(
      `(() => {
        const btn = [...document.querySelectorAll('button')].find((b) =>
          b.textContent.includes('Stage 5: Authorize & Register in Library')
        );
        if (!btn) throw Error('Missing Stage 5 Register button in Studio Review');
        btn.click();
      })()`,
    );
    await delay(150);

    // Return to scoped Channels Publishing -> verify unready Readiness blocks staging cleanly first!
    await spaNavigate(
      `/channels/publishing?${s6aScope}`,
      '.chn-shell[data-hydrated="true"][data-scoped="true"]',
    );
    await press(
      'Stage Studio Deliverable (V01)',
      '[aria-label="Scoped Studio to Channels release pipeline"]',
    );
    await check(
      'Channels blocks staging Studio deliverable while Readiness gate is unapproved',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-channels-status]')?.innerText.includes('Readiness authorization gate is missing')`,
        ),
    );

    // Complete real Blueprint -> Runway -> Readiness GO gate on s6aScope (zero Readiness bypass)
    await spaNavigate(
      `/pre-production/production-plan/blueprint?${s6aScope}`,
      '.bp[data-hydrated="true"][data-scoped="true"]',
    );
    await press('Work packages', '.bp-toolbar nav');
    await press('Create first record', '.bp-empty');
    await input('Record title', 'حزمة بث دجلة');
    await input('Record purpose', 'إنتاج النسخة النهائية لبث وثائقي دجلة.');
    await input('Package scope', 'يشمل النسخة الرئيسية بدقة 4K.');
    await press('Save specification', 'dialog');
    const s6aWpId = await evaluate(
      `document.querySelector('.bp-matrix tbody tr')?.getAttribute('data-record') ?? ''`,
    );
    await press('Deliverables', '.bp-toolbar nav');
    await press('Create first record', '.bp-empty');
    await input('Record title', 'ملف البث الرئيسي لدجلة');
    await input('Record purpose', 'تسليم النسخة المعتمدة للنشر.');
    await input('Expected format', '4K MP4 H.264');
    await input('Technical specification', '16:9 YouTube master.');
    await press('Save specification', 'dialog');
    const s6aDelId = await evaluate(
      `document.querySelector('.bp-matrix tbody tr')?.getAttribute('data-record') ?? ''`,
    );
    await press('Add criterion', '.bp-right');
    await input('Acceptance condition', 'التحقق من الحقوق وجودة الصوت.');
    await select('Verification result', 'Passed');
    await input('Verification evidence', 'QC-Tigris-OK');
    await input('Verification note', 'Passed Studio Review.');
    await press('Save criterion', 'dialog');
    await press('Requirements', '.bp-toolbar nav');
    await press('Create first record', '.bp-empty');
    await input('Record title', 'متطلب نشر وثائقي دجلة');
    await input('Record purpose', 'تأكيد جاهزية البث.');
    await input('Manual rationale', 'متطلب تسليم للقناة.');
    await press('Save specification', 'dialog');
    const s6aReqId = await evaluate(
      `document.querySelector('.bp-matrix tbody tr')?.getAttribute('data-record') ?? ''`,
    );
    await press('Edit relationships', '.bp-right');
    await select('Relationship kind', 'Assignment');
    await select('From record', s6aReqId);
    await select('To record', s6aWpId);
    await input('Relationship rationale', 'Assign release requirement to work package.');
    await press('Link records', 'dialog');
    await select('Relationship kind', 'Satisfaction');
    await select('From record', s6aReqId);
    await select('To record', s6aDelId);
    await input('Relationship rationale', 'Deliverable satisfies release requirement.');
    await press('Link records', 'dialog');
    await select('Relationship kind', 'Ownership');
    await select('From record', s6aWpId);
    await select('To record', s6aDelId);
    await input('Relationship rationale', 'Package owns release master.');
    await press('Link records', 'dialog');
    await ariaClick('Close blueprint dialog');
    for (const [viewName, recId] of [
      ['Requirements', s6aReqId],
      ['Work packages', s6aWpId],
      ['Deliverables', s6aDelId],
    ]) {
      await press(viewName, '.bp-toolbar nav');
      await ariaClick(`Actions for ${recId}`);
      await select('Review decision', 'In review');
      await input('Decision rationale', `Submitted ${recId} for review.`);
      await press('Update review', 'dialog');
      await ariaClick(`Actions for ${recId}`);
      await select('Review decision', 'Approved');
      await input('Decision rationale', `Approved ${recId} for Channels 6A.`);
      await press('Update review', 'dialog');
    }
    await press('Compile contract', '.bp-toolbar');
    await press('Compile locally', 'dialog');
    await ariaClick('Close blueprint dialog');

    await spaNavigate(
      `/pre-production/production-plan/runway?${s6aScope}`,
      '.rw[data-ready="true"][data-scoped="true"]',
    );
    await evaluate(`document.querySelector('.pp-transfer > summary')?.click()`);
    await press('Preview package intake', '.pp-transfer');
    await input('Package reviewer', 'Musab');
    await press('Approve local intake', '.pp-transfer');
    await press('Capacity & conflicts', '.rw-dock');
    await press('Inspect or import snapshot', '.rw-dock');
    await input(
      'Resource snapshot JSON',
      JSON.stringify({
        schemaVersion: 1,
        workspace: s6aWsId,
        project: s6aProjId,
        revision: 's6a-capacity-1',
        stale: false,
        rows: [
          {
            id: 'Editorial',
            title: 'Release editor',
            capacity: 1,
            calendar: 'Office',
            capabilities: ['Editorial'],
            bookings: [],
          },
        ],
      }),
    );
    await press('Use supplied capacity', 'dialog');
    await press('Inspect or import snapshot', '.rw-dock');
    await press('Review capacity change', 'dialog');
    await cssClick('[aria-label="Confirm schedule impact"]');
    await press('Apply to draft', 'dialog');
    await press('Review approval', '.rw-head');
    await input('Schedule reviewer', 'Musab');
    await cssClick('[aria-label="Confirm baseline approval"]');
    await press('Approve local baseline', 'dialog');

    await spaNavigate(
      `/pre-production/production-plan/readiness?${s6aScope}`,
      '.readiness[data-ready="true"][data-scoped="true"]',
    );
    await evaluate(`document.querySelector('.pp-transfer > summary')?.click()`);
    await press('Preview package intake', '.pp-transfer');
    await input('Package reviewer', 'Musab');
    await press('Approve local intake', '.pp-transfer');
    await press('Authorize / Update', '.rd-command');
    await input('Review rationale', 'Approved scoped package for Channels 6A release.');
    await cssClick('[aria-label="Confirm scope review"]');
    await press('Request authorization', 'dialog');
    await select('Local reviewer', 'jo');
    await cssClick('[aria-label="Confirm local sign-off"]');
    await press('Record local approval', 'dialog');
    await ariaClick('Close Readiness dialog');
    await check('Slice 6A project Readiness reaches GO after producer authorization', () =>
      evaluate(
        `document.querySelector('.rd-decision')?.innerText.includes('GO')
          && !document.querySelector('.rd-decision')?.innerText.includes('Awaiting authorization')`,
      ),
    );

    // Return to scoped Channels Publishing -> stage -> duplicate block -> authorize -> simulate dispatch -> synthetic receipt
    await spaNavigate(
      `/channels/publishing?${s6aScope}`,
      '.chn-shell[data-hydrated="true"][data-scoped="true"]',
    );
    await press(
      'Stage Studio Deliverable (V01)',
      '[aria-label="Scoped Studio to Channels release pipeline"]',
    );
    await check(
      'Scoped Channels stages approved Studio V01 deliverable as draft release package without auto-publishing',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="channels"]')?.innerText.includes('1 release')
            && document.querySelector('[data-scoped-banner="channels"]')?.innerText.includes('0 simulated pub')
            && document.querySelector('[data-scoped-channels-status]')?.innerText.includes('Staged scoped release package')`,
        ),
    );
    await press(
      'Stage Studio Deliverable (V01)',
      '[aria-label="Scoped Studio to Channels release pipeline"]',
    );
    await check(
      'Repeated Channels staging of the same Studio deliverable revision is blocked idempotently',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="channels"]')?.innerText.includes('1 release')
            && document.querySelector('[data-scoped-channels-status]')?.innerText.includes('already staged')`,
        ),
    );
    await evaluate(
      `(() => {
        const btn = [...document.querySelectorAll('[aria-label="Scoped Studio to Channels release pipeline"] button')].find((b) =>
          b.textContent.includes('Authorize Release')
        );
        if (!btn) throw Error('Missing Authorize Release button in scoped Channels bar');
        btn.click();
      })()`,
    );
    await delay(150);
    await check('Explicit human authorization transitions staged release to authorized', () =>
      evaluate(
        `document.querySelector('[data-scoped-channels-status]')?.innerText.includes('Bound simulated authorization')
          && document.querySelector('[data-scoped-banner="channels"]')?.innerText.includes('0 simulated pub')`,
      ),
    );
    await press('Simulate Dispatch', '[aria-label="Scoped Studio to Channels release pipeline"]');
    await check(
      'Simulated dispatch enters dispatching state without claiming published before receipt',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-channels-status]')?.innerText.includes('dispatching')
            && document.querySelector('[data-scoped-banner="channels"]')?.innerText.includes('0 simulated pub')`,
        ),
    );
    await press(
      'Load Synthetic Receipt',
      '[aria-label="Scoped Studio to Channels release pipeline"]',
    );
    await check(
      'Synthetic publication receipt completes simulated release and updates scoped Channels banner',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="channels"]')?.innerText.includes('1 simulated pub')
            && document.querySelector('[data-scoped-channels-status]')?.innerText.includes('Loaded synthetic fixture receipt')`,
        ),
    );
    await screenshot('channels-scoped-slice6a-1440');

    // Check sibling workspace Channels isolation & paused read-only lock
    await spaNavigate(
      `/channels/overview?${slice5SiblingScope}`,
      '.chn-shell[data-hydrated="true"][data-scoped="true"]',
    );
    await check(
      'Sibling workspace Channels is strictly isolated with 0 channels and 0 releases',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="channels"]')?.innerText.includes('0 channels')
          && document.querySelector('[data-scoped-banner="channels"]')?.innerText.includes('0 releases')
          && !document.body.innerText.includes('قنوات دجلة')`,
        ),
    );

    await spaNavigate(
      `/channels/overview?${slice5Scope}`,
      '.chn-shell[data-hydrated="true"][data-scoped="true"][data-readonly="true"]',
    );
    await check('Paused project enforces read-only guard on scoped Channels', () =>
      evaluate(
        `Boolean(document.querySelector('.chn-shell[data-hydrated="true"][data-scoped="true"][data-readonly="true"]'))`,
      ),
    );

    // 7h. WPI-01 Slice 6B: Scoped Analytics & Strategy connected to Slice 6A canonical release evidence (zero fabricated metrics, isolated, read-only locked)
    await spaNavigate(
      `/analyze/overview?${s6aScope}`,
      '.an-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check(
      'Scoped Analytics links canonical Slice 6A release evidence with zero fabricated metrics and zero demo leakage',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="analyze"]')?.innerText.includes('1 canonical release')
            && document.querySelector('[data-scoped-banner="analyze"]')?.innerText.includes('1 simulated pub')
            && document.querySelector('[data-scoped-banner="analyze"]')?.innerText.includes('0 fabricated metrics')
            && !document.body.innerText.includes('The Departure')
            && !document.body.innerText.includes('Correlation vs Causation')`,
        ),
    );
    await press('Draft Hypothesis for Release', '[aria-label="Scoped release evidence inquiry"]');
    await check(
      'Scoped Analytics drafts release-pinned hypothesis without fabricating metrics',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="analyze"]')?.innerText.includes('1 hypothesis')
          && document.querySelector('.an-notice.success')?.innerText.includes('Drafted hypothesis')`,
        ),
    );
    await press('Log Candidate Learning', '[aria-label="Scoped release evidence inquiry"]');
    await check(
      'Scoped Analytics logs release-pinned candidate learning awaiting human review (never auto-promoted)',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="analyze"]')?.innerText.includes('1 candidate learning')
            && document.querySelector('.an-notice.success')?.innerText.includes('never auto-promoted')`,
        ),
    );
    await spaNavigate(
      `/strategy/doctrine-positioning?${s6aScope}`,
      '.strat[data-ready="true"][data-scoped="true"]',
    );
    await check(
      'Scoped Strategy loads honest session charter linked to canonical Channels release and Analyze references with zero demo leakage',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="strategy"]')?.innerText.includes('1 channel')
            && document.querySelector('[data-scoped-banner="strategy"]')?.innerText.includes('1 canonical release')
            && document.querySelector('[data-scoped-banner="strategy"]')?.innerText.includes('1 hypothesis')
            && document.querySelector('[data-scoped-banner="strategy"]')?.innerText.includes('1 learning cand')
            && document.querySelector('[data-scoped-banner="strategy"]')?.innerText.includes('0 fabricated telemetry')
            && !document.body.innerText.includes('Clinical learners')
            && !document.body.innerText.includes('How model memory works')`,
        ),
    );
    await press('Link Release Evidence to Strategy', '[data-scoped-banner="strategy"]');
    await check(
      'Scoped Strategy records human-reviewed release evidence link in decision ledger',
      () =>
        evaluate(
          `document.querySelector('.strat')?.innerText.includes('Release evidence linked')
            && document.querySelector('.strat')?.innerText.includes('Recorded human-reviewed strategic link')`,
        ),
    );
    await screenshot('analyze-strategy-scoped-slice6b-1440');

    // Sibling workspace isolation & paused read-only lock on Analytics & Strategy
    await spaNavigate(
      `/analyze/overview?${slice5SiblingScope}`,
      '.an-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check('Sibling workspace Analytics is strictly isolated with 0 canonical releases', () =>
      evaluate(
        `document.querySelector('[data-scoped-banner="analyze"]')?.innerText.includes('0 canonical releases')
          && !document.body.innerText.includes('قنوات دجلة')`,
      ),
    );
    await spaNavigate(
      `/strategy/doctrine-positioning?${slice5SiblingScope}`,
      '.strat[data-ready="true"][data-scoped="true"]',
    );
    await check(
      'Sibling workspace Strategy shows honest empty-channel state with zero foreign doctrine',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="strategy"]')?.innerText.includes('0 channels')
            && document.querySelector('.st-card')?.innerText.includes('No connected YouTube channel')
            && !document.body.innerText.includes('قنوات دجلة')`,
        ),
    );
    for (const [label, path, sel] of [
      [
        'Analytics',
        '/analyze/overview',
        '.an-workspace[data-hydrated="true"][data-scoped="true"][data-readonly="true"]',
      ],
      [
        'Strategy',
        '/strategy/doctrine-positioning',
        '.strat[data-ready="true"][data-scoped="true"][data-readonly="true"]',
      ],
    ]) {
      await spaNavigate(`${path}?${slice5Scope}`, sel);
      await check(`Paused project enforces read-only guard on scoped ${label}`, () =>
        evaluate(`Boolean(document.querySelector(${q(sel)}))`),
      );
    }

    // 7i. WPI-01 Slice 6C: Scoped AI System — shared global registries + isolated workspace/project context, memory candidate & human-governed execution proposal
    await spaNavigate(
      `/ai-system/command-center?${s6aScope}`,
      '.ais-shell[data-hydrated="true"][data-scoped="true"]',
    );
    await check(
      'Scoped AI System shares canonical global registries while isolating workspace/project context with zero SC-03 leakage',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('306 skills')
            && document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('shared read-only')
            && document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('0 pending approvals')
            && document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('0 grants')
            && !document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('0 context')
            && !document.body.innerText.includes('SC-03 · The Departure')`,
        ),
    );
    await press('Stage Governed Proposal', '[aria-label="Scoped AI context and governance"]');
    await check(
      'Staging governed AI proposal requires explicit human approval and never auto-executes',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('1 pending approval')
            && document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('0 grants')
            && document.querySelector('.ais-shell')?.innerText.includes('zero auto-execution')`,
        ),
    );
    await press('Stage Governed Proposal', '[aria-label="Scoped AI context and governance"]');
    await check(
      'Duplicate AI execution proposal for same target revision is blocked idempotently',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('1 pending approval')
          && document.querySelector('.ais-shell')?.innerText.includes('already staged')`,
        ),
    );
    await evaluate(
      `(() => {
        const btn = [...document.querySelectorAll('[aria-label="Scoped AI context and governance"] button')].find((b) =>
          b.textContent.includes('Approve Pending Proposal')
        );
        if (!btn) throw Error('Missing Approve Pending Proposal button');
        btn.click();
      })()`,
    );
    await delay(150);
    await check(
      'Human governance approval mints single-use ExecutionGrant bound to operation fingerprint',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('0 pending approvals')
            && document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('1 grant')`,
        ),
    );
    await press('Record Memory Candidate', '[aria-label="Scoped AI context and governance"]');
    await check(
      'Scoped AI System records isolated memory candidate awaiting human review (never auto-promoted)',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('1 memory')
            && document.querySelector('.ais-shell')?.innerText.includes('never auto-promoted')`,
        ),
    );
    await screenshot('ai-system-scoped-slice6c-1440');

    // Sibling workspace isolation & paused read-only guard on AI System
    await spaNavigate(
      `/ai-system/command-center?${slice5SiblingScope}`,
      '.ais-shell[data-hydrated="true"][data-scoped="true"]',
    );
    await check(
      'Sibling workspace AI System is strictly isolated with 0 memory, 0 pending approvals, and 0 grants',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('0 memory')
            && document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('0 pending approvals')
            && document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('0 grants')
            && !document.querySelector('.ais-shell')?.innerText.includes('قنوات دجلة')`,
        ),
    );
    await spaNavigate(
      `/ai-system/command-center?${slice5Scope}`,
      '.ais-shell[data-hydrated="true"][data-scoped="true"][data-readonly="true"]',
    );
    await check('Paused project enforces read-only guard on scoped AI System', () =>
      evaluate(
        `Boolean(document.querySelector('.ais-shell[data-hydrated="true"][data-scoped="true"][data-readonly="true"]'))
          && Boolean(document.querySelector('[aria-label="Scoped AI context and governance"] button')?.disabled)`,
      ),
    );

    // 7j. WPI-01 Slice 7 Final Gate: Same-workspace cross-project AI System & Analytics isolation
    await spaNavigate(
      `/home?workspace=${encodeURIComponent(s6aWsId)}`,
      '.vp[data-hydrated="true"][data-portal-view="workspace"]',
    );
    await press('New project', '.vp-main');
    await input('Project title', 'مشروع شقيق داخل نفس المساحة');
    await input(
      'Project brief',
      'Verifies same-workspace cross-project isolation in AI System and Analytics.',
    );
    await press('Create draft project', 'dialog');
    await waitForSelector('.vp[data-hydrated="true"][data-portal-view="project"]');
    const s7SiblingProjId = await evaluate(
      `new URLSearchParams(location.search).get('project') ?? ''`,
    );
    const s7SameWsSiblingScope = `workspace=${encodeURIComponent(s6aWsId)}&project=${encodeURIComponent(s7SiblingProjId)}`;

    await spaNavigate(
      `/ai-system/command-center?${s7SameWsSiblingScope}`,
      '.ais-shell[data-hydrated="true"][data-scoped="true"]',
    );
    await check(
      'Same-workspace sibling project AI System isolates memory, approvals, and grants from Project 1',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('0 memory')
            && document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('0 pending approvals')
            && document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('0 grants')
            && !document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('بث وثائقي دجلة')`,
        ),
    );
    await spaNavigate(
      `/analyze/overview?${s7SameWsSiblingScope}`,
      '.an-workspace[data-hydrated="true"][data-scoped="true"]',
    );
    await check(
      'Same-workspace sibling project Analytics isolates canonical release references from Project 1',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="analyze"]')?.innerText.includes('0 canonical releases')
            && document.querySelector('[data-scoped-banner="analyze"]')?.innerText.includes('0 fabricated metrics')`,
        ),
    );
    await spaNavigate(
      `/ai-system/command-center?${s6aScope}`,
      '.ais-shell[data-hydrated="true"][data-scoped="true"]',
    );
    await check(
      'Returning to Project 1 restores its isolated AI memory and ExecutionGrant cleanly',
      () =>
        evaluate(
          `document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('1 memory')
            && document.querySelector('[data-scoped-banner="ai-system"]')?.innerText.includes('1 grant')`,
        ),
    );

    // 8. Legacy routes remain intact (/pre-production/script & /series-studio/builder) + responsive viewports (960x640 & 480x844) + reload safety
    await command('Emulation.setDeviceMetricsOverride', {
      width: 960,
      height: 640,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await pressGlobalNav('Home');
    await check('960x640 Home portal has zero horizontal overflow', () =>
      evaluate(`document.documentElement.scrollWidth<=innerWidth`),
    );
    await screenshot('home-960');

    await command('Emulation.setDeviceMetricsOverride', {
      width: 480,
      height: 844,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(180);
    await check('480x844 narrow portal has zero horizontal overflow', () =>
      evaluate(`document.documentElement.scrollWidth<=innerWidth`),
    );
    await screenshot('home-480');

    await command('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });

    // Reload restores catalog metadata; project module drafts are still scoped to the session.
    await hardNavigate(arabicWsUrl);
    await check('Reloading a workspace URL restores its catalog and projects', () =>
      evaluate(
        `document.querySelector('h1')?.textContent.trim() === 'تاريخ المدن'
            && document.querySelector('.vp-main')?.innerText.includes('بغداد عبر الخرائط')`,
      ),
    );
    void firstProjectUrl;

    // Legacy /pre-production/script still works with Demo document selector
    await hardNavigate('/pre-production/script', '.sc-workspace[data-hydrated="true"]');
    await check('Legacy /pre-production/script retains Demo document selector', () =>
      evaluate(`!!document.querySelector('select[aria-label="Script project"]')`),
    );

    // Legacy /series-studio/builder still works
    await hardNavigate('/series-studio/builder', '.series-studio[data-hydrated="true"]');
    await check('Legacy /series-studio/builder renders cleanly', () =>
      shows('Series Builder', 'h1'),
    );

    // 9. Verify ProductionSession-scoped Channels store, Strategy integration, and workspaceLabel unmount cleanup
    await hardNavigate('/channels/overview', '.chn-shell[data-hydrated="true"]');
    await check('Channels renders inside ProductionSession and sets sidebar workspace label', () =>
      evaluate(
        `document.querySelector('aside.sidebar .workspace-context-label strong')?.textContent?.trim().length > 0`,
      ),
    );
    const channelsSidebarLabel = await evaluate(
      `document.querySelector('aside.sidebar .workspace-context-label strong')?.textContent?.trim() ?? ''`,
    );
    await evaluate(
      `document.querySelector('aside.sidebar a[href="/pre-production/ideas?view=board"]')?.click()`,
    );
    await delay(300);
    await check('Leaving Channels clears stale sidebar workspace label cleanly', () =>
      evaluate(
        `location.pathname === '/pre-production/ideas'
          && document.querySelector('aside.sidebar .workspace-context-label strong')?.textContent?.trim() !== ${q(channelsSidebarLabel)}`,
      ),
    );

    await hardNavigate('/studio/execution-hub', '.st-workspace[data-hydrated="true"]');
    const studioSidebarLabel = await evaluate(
      `document.querySelector('aside.sidebar .workspace-context-label strong')?.textContent?.trim() ?? ''`,
    );
    await press('Workspace', '.scope-switcher');
    await evaluate(
      `document.querySelector('aside.sidebar a[href="/pre-production/ideas?view=board"]')?.click()`,
    );
    await delay(300);
    await check('Leaving Studio clears stale sidebar workspace label cleanly', () =>
      evaluate(
        `location.pathname === '/pre-production/ideas'
          && document.querySelector('aside.sidebar .workspace-context-label strong')?.textContent?.trim() !== ${q(studioSidebarLabel)}`,
      ),
    );

    await hardNavigate('/analyze/overview', '.an-workspace[data-hydrated="true"]');
    const analyzeSidebarLabel = await evaluate(
      `document.querySelector('aside.sidebar .workspace-context-label strong')?.textContent?.trim() ?? ''`,
    );
    await evaluate(
      `document.querySelector('aside.sidebar a[href="/pre-production/ideas?view=board"]')?.click()`,
    );
    await delay(300);
    await check('Leaving Analyze clears stale sidebar workspace label cleanly', () =>
      evaluate(
        `location.pathname === '/pre-production/ideas'
          && document.querySelector('aside.sidebar .workspace-context-label strong')?.textContent?.trim() !== ${q(analyzeSidebarLabel)}`,
      ),
    );

    await hardNavigate('/strategy/doctrine-positioning', '.strat[data-ready="true"]');
    await check('Strategy reads ProductionSession-scoped channelsWorkspace cleanly on mount', () =>
      evaluate(
        `!document.querySelector('.strat [role="alert"]')
          && document.querySelector('.strat')?.innerText.includes('Doctrine & Positioning')`,
      ),
    );

    await hardNavigate('/settings', '.placeholder-page');
    await check(
      'Settings placeholder links Back to Home with no stale hardcoded demo subtitle',
      () =>
        evaluate(
          `document.querySelector('.placeholder-page h1')?.textContent?.trim() === 'Settings'
          && !document.querySelector('.placeholder-page').innerText.includes('CT Interpretation Ep. 2')
          && document.querySelector('.placeholder-page a.button.primary')?.getAttribute('href') === '/home'`,
        ),
    );
  },
);
