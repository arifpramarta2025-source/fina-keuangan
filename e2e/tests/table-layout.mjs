// The transaction table keeps its columns apart at desktop and tablet widths.
import { open, seed, wipe, tx, goToTab, finish, OUT } from '../helpers.mjs';
import assert from 'assert';

const { browser, page, errors } = await open();
await wipe(page);

// Long merchants, notes and categories: the text most likely to push a column out.
await seed(page, [
  tx('a', 155000, '2026-11-05', {
    type: 'income',
    category: 'Insentif',
    merchant: 'Fee Les Privat',
    notes: 'Fee les privat murid matematika',
    paymentMethod: 'Transfer Bank',
    createdByName: 'Sari',
  }),
  tx('b', 1800000, '2026-11-03', {
    category: 'Kebutuhan Tempat Tinggal',
    subCategory: 'Sewa Kontrakan',
    budgetClassification: 'needs',
    merchant: 'Sewa Kontrakan',
    notes: 'Sewa kontrakan bulan November',
    paymentMethod: 'Transfer Bank',
  }),
  tx('c', 38575, '2026-11-03', {
    category: 'Hiburan / Healing',
    merchant: 'Google',
    notes:
      'Youtube premium seharga 38.575 pada tanggal 3 November 2026 dengan catatan yang sangat panjang sekali sampai melewati lebar kolom yang tersedia',
    paymentMethod: 'QRIS / E-Wallet',
    hasReceiptImage: true,
  }),
  tx('d', 125000000, '2026-11-02', {
    type: 'income',
    category: 'Keuangan dan Administrasi',
    subCategory: 'Minuman Kesehatan',
    merchant: 'Toko Dengan Nama Merchant Yang Sangat Panjang Sekali Di Bandung',
    paymentMethod: 'QRIS / E-Wallet',
  }),
]);
await page.reload();

for (const width of [900, 940, 1024, 1280]) {
  await page.setViewportSize({ width, height: 900 });
  await page.waitForTimeout(200);
  await goToTab(page, 'Riwayat');
  await page.locator('table:visible tbody tr:has(td)').first().waitFor();

  const measured = await page.evaluate(() => {
    const table = [...document.querySelectorAll('table')].find((element) => element.offsetParent);

    // Text that sticks out of its own cell, unless it is meant to be cut with "...".
    const spilling = [];
    for (const cell of table.querySelectorAll('td')) {
      const cellRight = cell.getBoundingClientRect().right;
      for (const element of cell.querySelectorAll('*')) {
        const box = element.getBoundingClientRect();
        const isCutOnPurpose = element.classList.contains('truncate');
        if (!isCutOnPurpose && box.width && box.right > cellRight + 0.5) {
          spilling.push(element.textContent.slice(0, 30));
        }
      }
    }

    return {
      contentWidth: document.documentElement.scrollWidth,
      windowWidth: innerWidth,
      tableAreaContentWidth: table.parentElement.scrollWidth,
      tableAreaWidth: table.parentElement.clientWidth,
      spilling,
    };
  });

  assert.deepEqual(measured.spilling, [], `text leaves its column at ${width}px`);
  assert.ok(measured.contentWidth <= measured.windowWidth, `page scrolls sideways at ${width}px`);
  assert.ok(
    measured.tableAreaContentWidth <= measured.tableAreaWidth,
    `table scrolls sideways at ${width}px`
  );
  await page.locator('table:visible').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/table-${width}.png` });
}

await goToTab(page, 'Dashboard');
await page.getByText('Transaksi Terbaru').scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/table-dash.png` });

await wipe(page);
await finish(browser, errors);
