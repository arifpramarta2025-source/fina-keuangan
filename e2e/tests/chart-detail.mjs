// Clicking a bar on the dashboard opens that day's or that category's detail, with figures
// that add up from the transactions.
import { open, seed, wipe, tx, step, finish, OUT } from '../helpers.mjs';
import assert from 'assert';

const { browser, page, errors } = await open();
await wipe(page);
await seed(page, [
  tx('gaji', 9_000_000, '2026-11-25', { type: 'income', category: 'Gaji', merchant: 'Kantor' }),
  tx('beras', 300_000, '2026-11-27', {
    category: 'Konsumsi Pokok',
    subCategory: 'Beras',
    merchant: 'Pasar',
  }),
  tx('sayur', 100_000, '2026-11-27', { category: 'Konsumsi Pokok', merchant: 'Warung Bu Ani' }),
  tx('ojek', 60_000, '2026-11-27', { category: 'Transportasi', merchant: 'Ojek' }),
  tx('honor', 500_000, '2026-11-27', {
    type: 'income',
    category: 'Insentif',
    merchant: 'Honor Les',
  }),
  tx('sewa', 1_800_000, '2026-11-03', { category: 'Kebutuhan Tempat Tinggal', merchant: 'Sewa' }),
]);
await page.reload();
await page.getByText('Alokasi Aturan Keuangan').waitFor({ timeout: 30_000 });

const dayBar = (dateText) =>
  page.locator('button[title^="Klik untuk melihat rincian transaksi tanggal"]', {
    hasText: dateText,
  });
const detail = page.getByRole('dialog');
const closeDetail = () => detail.getByRole('button', { name: 'Tutup', exact: true }).click();

step('A day shows its totals and its spending per category');
await dayBar('27 Nov').click();
await detail.waitFor();
let text = await detail.innerText();
assert.match(text, /Jumat, 27 November 2026/);
assert.match(text, /Pemasukan\s+\+Rp\s?500\.000/);
assert.match(text, /Pengeluaran\s+-Rp\s?460\.000/);
assert.match(text, /Kas Bersih\s+\+Rp\s?40\.000/);
assert.match(text, /Konsumsi Pokok\s+\(2x\)\s+Rp\s?400\.000 \(87%\)/);
assert.match(text, /Transportasi\s+\(1x\)\s+Rp\s?60\.000 \(13%\)/);
assert.match(text, /DAFTAR TRANSAKSI \(4\)/i);
await page.screenshot({ path: `${OUT}/chart-day.png` });

step('The list can be narrowed to money in or money out');
await detail.getByRole('button', { name: 'Masuk' }).click();
text = await detail.innerText();
assert.match(text, /Honor Les/);
assert.doesNotMatch(text, /Warung Bu Ani/);
await detail.getByRole('button', { name: 'Keluar' }).click();
text = await detail.innerText();
assert.match(text, /Warung Bu Ani/);
assert.doesNotMatch(text, /Honor Les/);
await closeDetail();

step('Another day starts with the whole list again');
await dayBar('3 Nov').click();
text = await detail.innerText();
assert.match(text, /Selasa, 3 November 2026/);
assert.match(text, /Sewa/);
assert.match(text, /Kas Bersih\s+-Rp\s?1\.800\.000/);
await closeDetail();

step('A category shows its share of the month and its subcategories');
await page
  .locator('button[title="Klik untuk melihat rincian pos pengeluaran kategori Konsumsi Pokok"]')
  .click();
text = await detail.innerText();
assert.match(text, /Total Pengeluaran\s+Rp\s?400\.000/);
// Rp400 ribu of the month's Rp2,26 juta of spending.
assert.match(text, /Porsi dari Total Belanja\s+17[.,]7%/);
assert.match(text, /Rata-rata \/ Transaksi\s+Rp\s?200\.000/);
assert.match(text, /Beras\s+\(1 transaksi\)\s+Rp\s?300\.000 \(75%\)/);
assert.match(text, /Umum \/ Lainnya\s+\(1 transaksi\)\s+Rp\s?100\.000 \(25%\)/);
await page.screenshot({ path: `${OUT}/chart-category.png` });
await page.keyboard.press('Escape');
await detail.waitFor({ state: 'detached' });

await wipe(page);
await finish(browser, errors);
