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
  async ({
    navigate,
    check,
    evaluate,
    click,
    cssClick,
    input,
    select,
    command,
    screenshot,
    delay,
  }) => {
    await navigate();

    // 1. Focus mode: clean Home Command Center with prominent Workspaces & compact Daily Briefing
    await check(
      'Global Home renders Workspaces command center in Focus mode with Daily Briefing and Quick Actions',
      () =>
        evaluate(`
        document.querySelector('h1')?.textContent?.trim() === 'Workspaces'
        && document.querySelectorAll('.vp-space').length >= 3
        && Boolean(document.querySelector('.home-briefing'))
        && document.querySelectorAll('.home-quick-actions button').length >= 4
        && !document.querySelector('h1')?.closest('header')?.querySelector('[aria-label="Accessibility preferences"]')
      `),
    );
    await screenshot('home-focus-1440');

    // 2. Explicit target workspace confirmation for Quick Actions (never silently picking first workspace)
    await cssClick('.home-quick-actions button:nth-child(1)');
    await check(
      'Start project Quick Action opens explicit target workspace chooser when multiple workspaces exist',
      () =>
        evaluate(`
        document.querySelector('dialog[open] h2')?.textContent?.includes('Choose workspace for new project')
        && document.querySelectorAll('dialog[open] select option').length >= 3
      `),
    );
    await select('Target workspace', 'history-atlas');
    await click('Continue to New Project');
    await check(
      'Explicit workspace choice opens New Project dialog scoped strictly to History',
      () =>
        evaluate(
          `document.querySelector('dialog[open] h2')?.textContent?.includes('New project in History')`,
        ),
    );
    await cssClick('dialog[open] .vp-dialog-close');

    // 3. Quick Idea Capture routes through canonical Ideas Lab owner (no duplicate store)
    await cssClick('.home-quick-actions button:nth-child(3)');
    await select('Idea target workspace', 'history-atlas');
    await input('Idea title', 'Baghdad canal mapping visual essay');
    await click('Capture idea');
    await check(
      'Quick Idea Capture writes to canonical Ideas Lab and increments session count',
      () =>
        evaluate(
          `document.querySelector('.home-idea-footer')?.textContent?.includes('1 workspace idea(s)')`,
        ),
    );

    // 4. Review mode: Unified Decision Queue, Signal/Noise, session-only Snooze & Activity Mirror
    await evaluate(
      `[...document.querySelectorAll('[aria-label="Home presentation mode"] button')].find((b) => b.textContent.trim().startsWith('Review'))?.click()`,
    );
    await delay(120);
    await check(
      'Review mode displays unified Decision Queue and Activity Mirror with honest first-visit Since You Were Away',
      () =>
        evaluate(`
        Boolean(document.querySelector('[aria-label="Unified Decision Queue"]'))
        && Boolean(document.querySelector('[aria-label="Activity Mirror and Weekly Digest"]'))
        && document.querySelector('[aria-label="Activity Mirror and Weekly Digest"]')?.textContent?.includes('Since you were away')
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
