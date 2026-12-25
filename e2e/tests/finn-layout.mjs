// The Finn screen fits phone widths and renders bold text.
import { chromium, openPage, goToTab, finish, OUT } from '../helpers.mjs';
import assert from 'assert';

const browser = await chromium.launch();

for (const width of [320, 390, 1280]) {
  const { context, page, errors } = await openPage(browser, { viewport: { width, height: 844 } });
  await goToTab(page, 'Finn AI');
  await page.getByText('Data keuangan terhubung').waitFor();

  // The greeting's **Finn** is drawn as bold text, not as asterisks.
  assert.equal(await page.getByText('**').count(), 0);
  assert.equal(await page.locator('strong', { hasText: 'Finn' }).count(), 1);

  const layout = await page.evaluate(() => {
    const scrollRows = [...document.querySelectorAll('.no-scrollbar')].filter(
      (element) => element.offsetParent
    );
    return {
      contentWidth: document.documentElement.scrollWidth,
      windowWidth: innerWidth,
      suggestionScrollbar: scrollRows[0] ? getComputedStyle(scrollRows[0]).scrollbarWidth : null,
    };
  });
  assert.ok(layout.contentWidth <= layout.windowWidth, `sideways scroll at ${width}px`);
  assert.equal(layout.suggestionScrollbar, 'none');

  await page.screenshot({ path: `${OUT}/finn-${width}.png` });
  assert.deepEqual(errors, []);
  await context.close();
}

await finish(browser);
