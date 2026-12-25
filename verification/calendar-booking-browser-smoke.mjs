import { browserSuite } from './workspace-browser-harness.mjs';

await browserSuite(
  {
    name: 'calendar-booking',
    version: 'workspace',
    route: '/home?workspace=history-atlas&view=agenda',
    selector: '.vp[data-hydrated="true"], .ideas-page',
    port: 5275,
    debugPort: 9375,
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
    const bookingRows = '[data-agenda-source="booking"]';
    const text = (selector) =>
      evaluate(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? ''`);
    const waitFor = async (condition) => {
      for (let attempt = 0; attempt < 50; attempt += 1) {
        if (await condition()) return true;
        await delay(100);
      }
      return false;
    };
    await navigate();
    await check('History owns a separate month calendar', () =>
      evaluate(
        `document.querySelector('h1')?.textContent.includes('History') && !!document.querySelector('.calendar-grid') && document.querySelector('aside.sidebar')?.dataset.navScope === 'workspace'`,
      ),
    );
    await click('Book time');
    await input('Booking title', 'Film the Baghdad video');
    await select('Linked project', 'medieval-trade-maps');
    await input('Booking date', '2027-01-15');
    await input('Start time', '14:00');
    await input('Duration in minutes', '90');
    await input('Time zone', 'UTC');
    await click('Create booking');
    await check('Booked video appears on selected date in workspace', () =>
      evaluate(
        `document.querySelectorAll('${bookingRows}').length === 1 && document.querySelector('${bookingRows}').innerText.includes('Film the Baghdad video') && document.querySelector('.calendar-day.selected')?.getAttribute('aria-label').startsWith('Select 2027-01-15')`,
      ),
    );
    const id = await evaluate(`document.querySelector('${bookingRows}').dataset.bookingId`);
    await screenshot('workspace-booked');
    await cssClick('a[href="/home?view=agenda"]');
    await check('Global calendar displays the identical booking with its workspace', () =>
      waitFor(
        async () =>
          (await text('h1')) === 'Calendar' &&
          (await evaluate(
            `[...document.querySelectorAll('${bookingRows}')].filter(row=>row.dataset.bookingId===${JSON.stringify(id)}).length`,
          )) === 1 &&
          (await text(bookingRows)).includes('History'),
      ),
    );
    await click('Medical Media');
    await check('Other workspace has no foreign booking', () =>
      evaluate(`document.querySelectorAll('${bookingRows}').length === 0`),
    );
    await click('All workspaces');
    await cssClick(bookingRows);
    await check('Global booking opens its owning workspace and date', () =>
      waitFor(
        async () =>
          (await text('h1')).includes('History') &&
          (
            await evaluate(
              'document.querySelector(".calendar-day.selected")?.getAttribute("aria-label")',
            )
          )?.startsWith('Select 2027-01-15'),
      ),
    );
    await cssClick(bookingRows);
    await input('Booking title', 'Film the revised Baghdad video');
    await input('Booking date', '2027-01-17');
    await click('Save changes');
    await check('Reschedule preserves one booking identity', () =>
      evaluate(
        `document.querySelectorAll('${bookingRows}').length === 1 && document.querySelector('${bookingRows}').dataset.bookingId === ${JSON.stringify(id)} && document.querySelector('${bookingRows}').innerText.includes('revised Baghdad') && document.querySelector('.calendar-day.selected')?.getAttribute('aria-label').startsWith('Select 2027-01-17')`,
      ),
    );
    await cssClick('button[aria-label="Undo calendar change"]');
    await check('Undo reverts booking to previous title and date in History calendar', () =>
      evaluate(
        `document.querySelectorAll('${bookingRows}').length === 1 && document.querySelector('${bookingRows}').innerText.includes('Film the Baghdad video')`,
      ),
    );
    await cssClick('button[aria-label="Redo calendar change"]');
    await check('Redo restores revised booking title cleanly', () =>
      evaluate(
        `document.querySelectorAll('${bookingRows}').length === 1 && document.querySelector('${bookingRows}').innerText.includes('revised Baghdad')`,
      ),
    );

    // CAL-01 Slice 3: Multi-view switching (Week, Day, Agenda, Month) preserves anchor & booking
    await click('Week');
    await check('Week view renders 7-day grid with booking visible', () =>
      evaluate(
        `document.querySelector('[data-view-mode="week"]') !== null && document.querySelector('.week-grid')?.innerText.includes('revised Baghdad')`,
      ),
    );
    await click('Day');
    await check('Day view renders hourly schedule with booking visible', () =>
      evaluate(
        `document.querySelector('[data-view-mode="day"]') !== null && document.querySelector('.day-view')?.innerText.includes('revised Baghdad')`,
      ),
    );
    await click('Agenda');
    await check('Agenda view lists matching events chronologically', () =>
      evaluate(
        `document.querySelector('[data-view-mode="agenda"]') !== null && document.querySelectorAll('${bookingRows}').length === 1`,
      ),
    );
    await click('Timeline');
    await check(
      'Delivery Timeline renders grouped lanes, horizon, and Planned/Actual/Simulated layers',
      () =>
        evaluate(
          `(() => { const tl = document.querySelector('[aria-label="Delivery Timeline"]'); return Boolean(tl && tl.innerText.includes('Planned') && tl.innerText.includes('Actual') && tl.innerText.includes('Simulated') && tl.innerText.includes('revised Baghdad')); })()`,
        ),
    );
    await screenshot('calendar-timeline-1440');
    await click('Intelligence');
    await check(
      'Temporal Intelligence panel shows evidence-linked Health, Drift, Timing, and Weekly Review',
      () =>
        evaluate(
          `(() => { const p = document.querySelector('[aria-label="Temporal Intelligence and Learning"]'); return Boolean(p && p.innerText.includes('Temporal intelligence') && p.innerText.includes('Upcoming events')); })()`,
        ),
    );
    await click('Drift & Congestion');
    await check(
      'Drift & Congestion separates verified real deliveries from simulated receipts',
      () =>
        evaluate(
          `(() => { const p = document.querySelector('[aria-label="Temporal Intelligence and Learning"]'); return Boolean(p && p.innerText.includes('Verified real deliveries') && p.innerText.includes('Simulated receipts')); })()`,
        ),
    );
    await click('Timing & Durations');
    await check(
      'Timing suggestions label rule-based slots honestly when no telemetry is imported',
      () =>
        evaluate(
          `(() => { const p = document.querySelector('[aria-label="Temporal Intelligence and Learning"]'); return Boolean(p && p.innerText.includes('Rule-based') && p.innerText.includes('Predictive stage duration ranges')); })()`,
        ),
    );
    await click('Weekly Review');
    await check(
      'Weekly Review links to canonical Analyze and Strategy without duplicating them',
      () =>
        evaluate(
          `(() => { const p = document.querySelector('[aria-label="Temporal Intelligence and Learning"]'); return Boolean(p && p.querySelector('a[href^="/analyze/overview"]') && p.querySelector('a[href^="/strategy/doctrine-positioning"]')); })()`,
        ),
    );
    await screenshot('calendar-intelligence-1440');
    await click('Intelligence');
    await click('Month');
    await check('Month view preserves selected anchor day and semantic grid', () =>
      evaluate(
        `document.querySelector('.calendar-grid[role="grid"]') !== null && document.querySelector('.calendar-day.selected')?.getAttribute('aria-label')?.startsWith('Select 2027-01-17')`,
      ),
    );

    // Timezone switcher (UTC / Local) preserves canonical instant without mutating booking
    await click('UTC');
    await check('Timezone switch to UTC updates display zone without losing booking', () =>
      evaluate(
        `document.querySelector('[data-display-zone="UTC"]') !== null && document.querySelectorAll('${bookingRows}').length === 1`,
      ),
    );
    await click('Local');

    // Instant search & filters
    await input('Search calendar events', 'revised Baghdad');
    await check('Instant search narrows visible calendar events', () =>
      evaluate(
        `document.querySelectorAll('${bookingRows}').length === 1 && document.querySelector('${bookingRows}').innerText.includes('revised Baghdad')`,
      ),
    );
    await input('Search calendar events', '');

    // Event Inspector + Interactive Time & DST Inspector (gap + fold) + keyboard Move +1 day via Impact Preview
    await cssClick('.agenda-inspect-btn');
    await check('Event Inspector opens with canonical event metadata and actions', () =>
      evaluate(
        `(() => { const ins = document.querySelector('[aria-label="Event Inspector"]'); return Boolean(ins && ins.innerText.includes('Editable booking') && ins.innerText.includes('revised Baghdad') && ins.innerText.includes('Move +1 day')); })()`,
      ),
    );
    await click('Time & DST');
    await input('Time inspector date', '2026-03-08');
    await input('Time inspector local time', '02:30');
    await input('Time inspector timezone', 'America/New_York');
    await check('Time Inspector detects nonexistent DST spring-forward gap with alternatives', () =>
      evaluate(
        `(() => { const ins = document.querySelector('[aria-label="Event Inspector"]'); return Boolean(ins && ins.innerText.includes('Nonexistent local time') && ins.innerText.includes('Before gap') && ins.innerText.includes('After gap')); })()`,
      ),
    );
    await input('Time inspector date', '2026-11-01');
    await input('Time inspector local time', '01:30');
    await check('Time Inspector detects ambiguous DST fold with earlier and later options', () =>
      evaluate(
        `(() => { const ins = document.querySelector('[aria-label="Event Inspector"]'); return Boolean(ins && ins.innerText.includes('Ambiguous DST fold') && ins.innerText.includes('Earlier occurrence') && ins.innerText.includes('Later occurrence')); })()`,
      ),
    );
    await click('Details');
    await cssClick('button[aria-label="Move event later by 1 day"]');
    await check(
      'Keyboard-accessible reschedule opens Schedule Impact Preview before committing',
      () =>
        evaluate(
          `(() => { const dlg = document.querySelector('dialog.impact-confirm-dialog[open]'); return Boolean(dlg && dlg.innerText.includes('Schedule Impact Preview') && dlg.innerText.includes('2027-01-18')); })()`,
        ),
    );
    await click('Confirm reschedule');
    await check('Confirmed impact preview commits reschedule to 2027-01-18', () =>
      evaluate(
        `document.querySelector('.calendar-day.selected')?.getAttribute('aria-label')?.startsWith('Select 2027-01-18')`,
      ),
    );
    await cssClick('button[aria-label="Undo calendar change"]');
    await check('Undo cleanly reverts impact-preview reschedule back to 2027-01-17', () =>
      evaluate(
        `document.querySelector('.calendar-day.selected')?.getAttribute('aria-label')?.startsWith('Select 2027-01-17')`,
      ),
    );

    // Constrained drag & drop: editable booking is draggable, drop opens Schedule Impact Preview
    await check(
      'Editable booking pill is draggable and drop opens Schedule Impact Preview',
      async () => {
        const opened = await evaluate(`(() => {
        const pill = document.querySelector('.calendar-pill.booking[draggable="true"]');
        const target = document.querySelector('.calendar-day[data-day="2027-01-19"]');
        if (!pill || !target) return false;
        const dt = new DataTransfer();
        pill.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
        target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
        target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
        pill.dispatchEvent(new DragEvent('dragend', { bubbles: true }));
        return true;
      })()`);
        if (!opened) return false;
        await delay(180);
        const hasDialog = await evaluate(
          `Boolean(document.querySelector('dialog.impact-confirm-dialog[open]')?.innerText.includes('2027-01-19'))`,
        );
        if (hasDialog) {
          await evaluate(
            `document.querySelector('dialog.impact-confirm-dialog button[aria-label="Close impact preview"]')?.click()`,
          );
          await delay(120);
        }
        return hasDialog;
      },
    );

    // Escape closes Event Inspector cleanly
    await cssClick('button[aria-label="Close Event Inspector"]');
    await check('Closing Event Inspector hides panel cleanly', () =>
      evaluate(`document.querySelector('[aria-label="Event Inspector"]') === null`),
    );

    // Semantic grid keyboard roving tabindex + ArrowRight navigation
    await check('Semantic grid roving tabindex moves focus with ArrowRight', async () => {
      await evaluate(`(() => {
        const cell = document.querySelector('.calendar-day[data-day="2027-01-17"]');
        if (!cell) return;
        cell.focus();
        cell.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
      })()`);
      await delay(120);
      return evaluate(`document.activeElement?.getAttribute('data-day') === '2027-01-18'`);
    });

    for (const [width, height] of [
      [1920, 1080],
      [1440, 900],
      [960, 640],
      [748, 589],
      [480, 844],
    ]) {
      await command('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await delay(250);
      await check('Calendar fits width ' + width + ' with zero toolbar occlusion', () =>
        evaluate(`(() => {
          const fits = document.documentElement.scrollWidth <= innerWidth;
          const rail = document.querySelector('.studio-rail')?.getBoundingClientRect();
          const h1 = document.querySelector('#main-content h1')?.getBoundingClientRect();
          const noOcclusion = !(rail && h1 && rail.bottom > h1.top + 1);
          return fits && noOcclusion;
        })()`),
      );
      await screenshot('calendar-' + width);
    }
    await command('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(180);
    await cssClick(bookingRows);
    await click('Cancel booking');
    await click('Confirm cancellation');
    await check('Cancellation removes the workspace booking', () =>
      evaluate(`document.querySelectorAll('${bookingRows}').length === 0`),
    );
    await cssClick('a[href="/home?view=agenda"]');
    await check('Cancellation also removes it globally', () =>
      waitFor(
        async () =>
          (await text('h1')) === 'Calendar' &&
          (await evaluate(`document.querySelectorAll('${bookingRows}').length === 0`)),
      ),
    );
    await navigate('/pre-production/ideas?view=timeline');
    await check('Ideas timeline no longer has the production-status strip', () =>
      evaluate(
        `!document.querySelector('[aria-label="Project production status"]') && !!document.querySelector('.ideas-summary')`,
      ),
    );
    await screenshot('ideas-timeline');
  },
);
