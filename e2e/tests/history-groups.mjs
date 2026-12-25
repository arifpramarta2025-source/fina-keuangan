// The history reads like a cash book: one heading per day with that day's totals, on phones and
// on the desktop table. Sorting by amount goes back to a flat list.
import { open, seed, wipe, tx, finish, assertNoSideScroll, OUT, TODAY } from '../helpers.mjs';
import assert from 'assert';

const today = TODAY;

const { browser, page, errors } = await open();
await wipe(page);
await seed(page, [
  tx('t1', 25000, today, { merchant: 'Kopi Hari Ini' }),
  tx('a1', 2000, '2026-11-27', { merchant: 'Parkir Badminton', category: 'Transportasi' }),
  tx('a2', 60000, '2026-11-27', { merchant: 'Paket Internet', category: 'Komunikasi' }),
  tx('b1', 1800000, '2026-11-26', { merchant: 'Sewa Kontrakan' }),
  tx('b2', 500000, '2026-11-26', {
    type: 'income',
    category: 'Insentif',
    merchant: 'Honor Les',
  }),
]);
await page.reload();

const openHistory = async () => {
  await page.locator('nav button:visible', { hasText: 'Riwayat' }).first().click();
  await page.getByText(/dari 5 transaksi/).waitFor();
};

// Phone: a section per day, newest first, each card without its own date.
await page.setViewportSize({ width: 390, height: 844 });
await openHistory();
const sections = page.locator('section[aria-label^="Transaksi "]:visible');
assert.equal(await sections.count(), 3);
const phone = await sections.evaluateAll((list) => list.map((s) => s.innerText));
assert.match(phone[0], /Hari ini/);
assert.match(phone[0], /Kopi Hari Ini/);
assert.match(phone[1], /^27\s/);
assert.match(phone[1], /Jumat/);
assert.match(phone[1], /-Rp\s?62\.000/);
assert.match(phone[1], /Parkir Badminton/);
assert.match(phone[1], /Paket Internet/);
assert.match(phone[2], /Kamis/);
assert.match(phone[2], /\+Rp\s?500\.000/);
assert.match(phone[2], /-Rp\s?1\.800\.000/);
assert.doesNotMatch(phone[1], /27 Nov 2026/, 'tanggal tidak diulang di kartu');
await assertNoSideScroll(page, 'history on a phone');
await page.screenshot({ path: `${OUT}/groups-phone.png`, fullPage: true });

// Oldest first puts the days the other way round.
await page
  .locator('select:visible')
  .filter({ hasText: 'Tanggal Terbaru' })
  .selectOption('date-asc');
const firstAsc = await sections.first().innerText();
assert.match(firstAsc, /Kamis/);

// Sorting by amount: no day headings, each card shows its date again.
await page
  .locator('select:visible')
  .filter({ hasText: 'Tanggal Terbaru' })
  .selectOption('amount-desc');
assert.equal(await sections.count(), 0);
assert.match(await page.locator('ul:visible li').first().innerText(), /26 Nov 2026/);
await page
  .locator('select:visible')
  .filter({ hasText: 'Tanggal Terbaru' })
  .selectOption('date-desc');

// Desktop table: a heading row per day group, the column keeps only the payment method.
await page.setViewportSize({ width: 1280, height: 900 });
await openHistory();
const table = page.locator('table:visible');
await table.locator('tbody tr').first().waitFor();
assert.equal(await table.locator('tbody').count(), 3);
assert.equal(await table.locator('th[scope=rowgroup]').count(), 3);
assert.match(await table.locator('thead').innerText(), /METODE/i);
assert.doesNotMatch(await table.locator('thead').innerText(), /TANGGAL/i);
const secondGroup = await table.locator('tbody').nth(1).innerText();
assert.match(secondGroup, /Jumat[\s\S]*(Parkir Badminton|Paket Internet)/);
assert.match(secondGroup, /Parkir Badminton/);
assert.match(secondGroup, /Paket Internet/);
assert.doesNotMatch(secondGroup, /27 Nov 2026/);
await assertNoSideScroll(page, 'history on a desktop');
await table.scrollIntoViewIfNeeded();
await page.screenshot({ path: `${OUT}/groups-desktop.png` });

// Dark mode keeps the headings readable.
await page.evaluate(() => document.documentElement.classList.add('dark'));
await page.setViewportSize({ width: 390, height: 844 });
await sections.first().scrollIntoViewIfNeeded();
await page.screenshot({ path: `${OUT}/groups-phone-dark.png` });

await finish(browser, errors);
