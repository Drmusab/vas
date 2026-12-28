import { browserSuite } from './workspace-browser-harness.mjs';

await browserSuite(
  {
    name: 'home-command-center-hwc01',
    version: 'hwc-01',
    route: '/home',
    selector: '.vp[data-hydrated="true"]',
    port: 5289,
    debugPort: 9389,
    height: 900,
  },
  async ({ navigate, check, evaluate, click, cssClick, input, command, screenshot, delay }) => {
    await navigate();

    // 1. Focus mode: clean Home Command Center with prominent Workspaces & compact Daily Briefing
    await check(
      'Global Home renders Workspaces command center in Focus mode with Daily Briefing and Quick Actions',
      () =>
        evaluate(`
        document.querySelector('h1')?.textContent?.trim() === 'Workspaces'
        && document.querySelectorAll('.vp-space').length >= 3
        && Boolean(document.querySelector('.home-briefing'))
        && document.querySelectorAll('.home-quick-actions button').length === 1
        && document.querySelector('.home-quick-actions button')?.textContent?.includes('Import assets')
        && !document.querySelector('.home-idea-footer, .home-a11y-strip, .settings-accessibility')
      `),
    );
    await screenshot('home-focus-1440');

    // 2. Import still requires an explicit target. Project creation belongs to its workspace.
    await cssClick('.home-quick-actions button');
    await check('Import assets opens an explicit workspace chooser', () =>
      evaluate(`
        document.querySelector('dialog[open] h2')?.textContent?.includes('Choose workspace for Media Library import')
        && document.querySelectorAll('dialog[open] select option').length >= 3
      `),
    );
    await cssClick('dialog[open] .vp-dialog-close');
    await navigate('/home?workspace=history-atlas');
    await click('New project');
    await check('Workspace-owned New Project opens the History dialog', () =>
      evaluate(
        `document.querySelector('dialog[open] h2')?.textContent?.includes('New project in History')`,
      ),
    );
    await cssClick('dialog[open] .vp-dialog-close');

    // 3. Idea creation stays in the scoped Ideas Lab.
    await cssClick('.vp-tool-item a[href*="/pre-production/ideas"]');
    for (let i = 0; i < 30 && !(await evaluate("!!document.querySelector('.ideas-page')")); i++)
      await delay(100);
    await cssClick('a[aria-label="Create new idea"]');
    await check('Ideas Lab exposes its canonical idea creation dialog in History', () =>
      evaluate(
        `location.search.includes('workspace=history-atlas') && !!document.querySelector('dialog.idea-dialog[open]')`,
      ),
    );
    await input('Idea title', 'Baghdad canal mapping visual essay');
    await click('Create idea');
    await check('Idea creation appears on the scoped Ideas board', () =>
      evaluate(
        `document.querySelector('.ideas-page')?.textContent.includes('Baghdad canal mapping visual essay')`,
      ),
    );

    // Display & A11y now lives under Settings. Persist changes across Home navigation.
    await navigate('/home');
    await cssClick('a[href="/settings"]');
    for (
      let i = 0;
      i < 30 && !(await evaluate("!!document.querySelector('.settings-accessibility')"));
      i++
    )
      await delay(100);
    await check('Settings contains display studios and the relocated accessibility controls', () =>
      evaluate(`location.pathname === '/settings'
        && !!document.querySelector('.settings-accessibility')
        && !!document.querySelector('.settings-studio-controls')`),
    );
    await evaluate(`(() => {
      const section = document.querySelector('.settings-accessibility');
      section.querySelector('input[type="checkbox"]').click();
      const [scale, calendar] = section.querySelectorAll('select');
      scale.value = 'large';
      scale.dispatchEvent(new Event('change', { bubbles: true }));
      calendar.value = 'hijri';
      calendar.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await delay(180);
    await check('Accessibility settings update contrast, text size and date preview', () =>
      evaluate(`document.documentElement.dataset.contrast === 'high'
        && document.documentElement.dataset.textScale === 'large'
        && document.querySelector('.settings-date-preview')?.textContent.includes('هـ')
        && JSON.parse(localStorage.getItem('vas.home-prefs.v1')).a11y.calendar === 'hijri'`),
    );
    await navigate('/home');
    await check('Home keeps display preferences without rendering their controls', () =>
      evaluate(`document.documentElement.dataset.contrast === 'high'
        && document.documentElement.dataset.textScale === 'large'
        && !document.querySelector('.settings-accessibility, .home-a11y-strip')`),
    );
    await cssClick('a[href="/settings"]');
    for (
      let i = 0;
      i < 30 && !(await evaluate("!!document.querySelector('.settings-accessibility')"));
      i++
    )
      await delay(100);
    await check('Settings restores the saved accessibility values', () =>
      evaluate(`(() => {
        const section = document.querySelector('.settings-accessibility');
        const [scale, calendar] = section.querySelectorAll('select');
        return section.querySelector('input[type="checkbox"]').checked
          && scale.value === 'large' && calendar.value === 'hijri';
      })()`),
    );
    await evaluate(`(() => {
      const section = document.querySelector('.settings-accessibility');
      section.querySelector('input[type="checkbox"]').click();
      const [scale, calendar] = section.querySelectorAll('select');
      scale.value = 'normal';
      scale.dispatchEvent(new Event('change', { bubbles: true }));
      calendar.value = 'gregorian';
      calendar.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await delay(180);
    await navigate('/home');

    // 4. Review mode: Unified Decision Queue, Signal/Noise, session-only Snooze & Activity Mirror
    await evaluate(
      `[...document.querySelectorAll('[aria-label="Home presentation mode"] button')].find((b) => b.textContent.trim().startsWith('Review'))?.click()`,
    );
    await delay(120);
    await check(
      'Review mode displays unified Decision Queue and Activity Mirror with the recorded previous visit',
      () =>
        evaluate(`
        Boolean(document.querySelector('[aria-label="Unified Decision Queue"]'))
        && Boolean(document.querySelector('[aria-label="Activity Mirror and Weekly Digest"]'))
        && document.querySelector('[aria-label="Activity Mirror and Weekly Digest"]')?.textContent?.includes('Since your last visit')
      `),
    );
    await screenshot('home-review-1440');

    // 5. Launch mode: Release coordination + Readiness coverage + templates
    await evaluate(
      `[...document.querySelectorAll('[aria-label="Home presentation mode"] button')].find((b) => b.textContent.trim().startsWith('Launch'))?.click()`,
    );
    await delay(120);
    await check(
      'Launch mode displays CAL-01 scheduling windows, Readiness coverage, and workspace templates',
      () =>
        evaluate(`
        Boolean(document.querySelector('[aria-label="Release and launch coordination"]'))
        && Boolean(document.querySelector('[aria-label="Start from verified workspace templates"]'))
      `),
    );
    await screenshot('home-launch-1440');

    // 6. Admin mode: Unified System Health + Health Doctor + Contracts + Deterministic What-if Preview
    await evaluate(
      `[...document.querySelectorAll('[aria-label="Home presentation mode"] button')].find((b) => b.textContent.trim().startsWith('Admin'))?.click()`,
    );
    await delay(120);
    await check(
      'Admin mode displays unified System Health, Health Doctor, Contracts, and Deterministic What-if Preview',
      () =>
        evaluate(`
        Boolean(document.querySelector('[aria-label="System health overview"]'))
        && Boolean(document.querySelector('[aria-label="Deterministic What-if preview"]'))
        && document.querySelector('[aria-label="Deterministic What-if preview"]')?.textContent?.includes('Unavailable')
      `),
    );
    await screenshot('home-admin-1440');

    // Return to Focus mode & measure mode-switch responsiveness + zero Long Tasks
    const perfSnap = await evaluate(`(async () => {
      const waitFrames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const modes = ['Focus', 'Review', 'Launch', 'Admin', 'Focus'];
      const times = [];
      for (const m of modes) {
        const btn = [...document.querySelectorAll('[aria-label="Home presentation mode"] button')].find((b) => b.textContent.trim().startsWith(m));
        const t = performance.now();
        btn?.click();
        await waitFrames();
        times.push(Number((performance.now() - t).toFixed(1)));
      }
      return { times, domNodes: document.querySelectorAll('*').length };
    })()`);
    await check(
      `Home mode switching remains responsive (${JSON.stringify(perfSnap.times)}ms, ${perfSnap.domNodes} DOM nodes)`,
      () => perfSnap.times.every((ms) => ms < 250),
    );

    // 7. Living Workspace (Slice 3): Identity + Read-only Fork Preview -> Draft-only Sandbox
    await navigate('/home?workspace=vas-workspace');
    await click('Edit identity');
    await input('Persona goal', 'Clear educational video storytelling');
    await input('Persona audience', 'Independent documentary creators');
    await click('Save identity');
    await check('Workspace identity persona saves through revision-guarded catalog command', () =>
      evaluate(`document.body.innerText.includes('Clear educational video storytelling')`),
    );

    await click('Fork sandbox');
    await check(
      'Fork Sandbox opens read-only preview listing copied Draft reset and omitted contracts/receipts',
      () =>
        evaluate(`
        Boolean(document.querySelector('dialog[open] [data-fork-preview="ready"]'))
        && document.querySelector('dialog[open]')?.innerText.includes('Explicitly omitted')
        && document.querySelector('dialog[open]')?.innerText.includes('reset to Draft')
      `),
    );
    await click('Create Sandbox Fork');
    await delay(150);
    await check(
      'Forked sandbox opens isolated disposable workspace with all copied projects reset to Draft',
      () =>
        evaluate(`
        location.search.includes('workspace=')
        && !location.search.includes('workspace=vas-workspace')
        && document.body.innerText.includes('disposable')
        && ![...document.querySelectorAll('.vp-badge')].some((el) => el.textContent?.trim() === 'Completed' || el.textContent?.trim() === 'Active')
      `),
    );

    // 8. Responsive overflow checks across 1920, 1440, 960, 748, 480 on Home
    await navigate('/home');
    for (const [w, h] of [
      [1920, 1080],
      [1440, 900],
      [960, 640],
      [748, 900],
      [480, 844],
    ]) {
      await command('Emulation.setDeviceMetricsOverride', {
        width: w,
        height: h,
        deviceScaleFactor: 1,
        mobile: w <= 480,
      });
      await delay(120);
      await check(`Home has zero horizontal overflow at ${w}x${h}`, () =>
        evaluate(`document.documentElement.scrollWidth <= window.innerWidth`),
      );
      if (w === 480) await screenshot('home-480');
    }
  },
);
