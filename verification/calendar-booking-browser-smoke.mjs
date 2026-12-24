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
    for (const [width, height] of [
      [1440, 900],
      [1069, 589],
      [748, 589],
    ]) {
      await command('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await delay(250);
      await check('Calendar fits width ' + width, () =>
        evaluate('document.documentElement.scrollWidth <= innerWidth'),
      );
      await screenshot('calendar-' + width);
    }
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
