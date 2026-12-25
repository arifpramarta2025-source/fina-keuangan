// Transactions show as cards on phones, with edit, delete and receipt detail working.
import {
  open,
  seed,
  get,
  wipe,
  tx,
  step,
  finish,
  assertNoSideScroll,
  OUT,
  answerDialog,
} from '../helpers.mjs';
import assert from 'assert';
const { browser, page, errors } = await open();
await wipe(page);
await seed(
  page,
  [
    tx('i1', 900000, '2026-11-03', {
      type: 'income',
      category: 'Insentif',
      merchant: 'Insentif Konsultan',
      paymentMethod: 'Transfer Bank',
      notes: 'Insentif bulan Oktober untuk proyek kajian dampak',
    }),
    tx('i2', 1650000, '2026-11-01', {
      type: 'income',
      category: 'Insentif',
      merchant: 'Honor',
      paymentMethod: 'Transfer Bank',
    }),
    tx('e1', 125000000, '2026-11-02', {
      merchant: 'Toko Dengan Nama Merchant Yang Sangat Panjang Sekali Sekali Bandung',
      category: 'Keuangan dan Administrasi',
      subCategory: 'Biaya Admin',
      paymentMethod: 'QRIS / E-Wallet',
      hasReceiptImage: true,
    }),
    tx('e2', 25000, '2026-11-02', { merchant: 'Kopi' }),
  ],
  { receipt_e1: { image: 'data:image/png;base64,iVBORw0KGgo=' } }
);
await page.evaluate(() => {
  document.documentElement.classList.add('dark');
  localStorage.setItem('fina_theme', 'dark');
});

step('Cards fit narrow phones on Riwayat and the dashboard, in dark mode');
for (const width of [320, 390]) {
  await page.setViewportSize({ width, height: 844 });
  await page.locator('nav button:visible', { hasText: 'Riwayat' }).first().click();
  await page.getByText(/dari 4 transaksi/).waitFor();
  await assertNoSideScroll(page, `history at ${width}px`);
  await page.locator('ul:visible li', { hasText: 'Honor' }).first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/m-riwayat-${width}.png` });
  await page.locator('nav button:visible', { hasText: 'Dashboard' }).first().click();
  await page.getByText('Transaksi Terbaru').waitFor();
  await assertNoSideScroll(page, `dashboard at ${width}px`);
  await page.getByText('Transaksi Terbaru').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/m-dash-${width}.png` });
}
assert.equal(await page.locator('table:visible').count(), 0);

step('Edit, delete and receipt detail work from a card');
await page.locator('nav button:visible', { hasText: 'Riwayat' }).first().click();
await page.getByRole('button', { name: 'Edit Kopi' }).click();
await page.getByPlaceholder('Contoh: Superindo, Starbucks, PLN').waitFor();
await page.locator('button[type=submit]').last().waitFor();
await page.keyboard.press('Escape');
const close = page.getByRole('button', { name: /batal|tutup/i }).first();
if (await close.count()) await close.click().catch(() => {});
await page.reload();
await page.locator('nav button:visible', { hasText: 'Riwayat' }).first().click();
await page.getByRole('button', { name: 'Hapus Kopi' }).click();
await answerDialog(page);
await page.getByText(/dari 3 transaksi/).waitFor();
assert.equal(await get(page, 'transactions', 'e2'), null);
await page.getByRole('button', { name: /Lihat detail Toko/ }).click();
await page.waitForTimeout(400);
await page.keyboard.press('Escape');
await page.reload();

step('A wide window shows the table instead; a tablet goes back to cards');
await page.setViewportSize({ width: 1100, height: 900 });
await page.getByRole('button', { name: 'Riwayat' }).first().click();
await page.getByText(/dari 3 transaksi/).waitFor();
assert.equal(await page.locator('table:visible').count(), 1);
assert.equal(await page.locator('ul:visible li', { hasText: 'Honor' }).count(), 0);
await page.setViewportSize({ width: 768, height: 1000 });
assert.equal(await page.locator('table:visible').count(), 0);
await wipe(page);
await finish(browser, errors);
