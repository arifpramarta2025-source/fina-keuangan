// Only recent months load on open; older history, CSV, backup and Hapus Semua stay complete.
import {
  open,
  get,
  wipe,
  tx,
  step,
  finish,
  downloadFrom,
  countTransactions,
  answerDialog,
  OUT,
} from '../helpers.mjs';
import assert from 'assert';
import fs from 'fs';
const { browser, page, errors } = await open();
await wipe(page);

// 53 transactions: 21 inside the three months that load on open, 32 older.
const rows = [];
for (let index = 0; index < 20; index++) {
  // October and November 2026, spread over the first nine days.
  rows.push(tx('r' + index, 1000, '2026-1' + (index % 2) + '-0' + ((index % 9) + 1)));
}
rows.push(tx('edgeIn', 1, '2026-09-01')); // the first day that still loads
rows.push(tx('edgeOut', 2, '2026-08-31', { merchant: 'Batas Agustus' })); // the last day that does not
for (let index = 0; index < 30; index++) {
  rows.push(tx('j' + index, 500, '2026-06-1' + (index % 9)));
}
rows.push(tx('tua', 9, '2024-02-02', { merchant: 'Toko Purba', hasReceiptImage: true }));
await page.evaluate(async (rows) => {
  const { doc, writeBatch } = window.__fs;
  const uid = window.__auth.currentUser.uid;
  const batch = writeBatch(window.__db);
  for (const row of rows) {
    batch.set(doc(window.__db, 'users', uid, 'transactions', row.id), { ...row, userId: uid });
  }
  batch.set(doc(window.__db, 'users', uid, 'settings', 'receipt_tua'), { image: 'x' });
  await batch.commit();
}, rows);

step('The dashboard counts every transaction, loaded or not');
await page.reload();
await page.getByText('Riwayat').first().waitFor();
await page.getByText('Lihat Semua Transaksi (53)').waitFor();

step('History shows the recent months and loads older ones on request');
await page.getByText('Lihat Semua Transaksi (53)').click();
await page.getByText('32 transaksi lebih lama belum dimuat').waitFor();
assert.match(await page.getByText(/Menampilkan/).innerText(), /dari 21 transaksi/);
await page.setViewportSize({ width: 390, height: 844 });
await page.getByText('belum dimuat').scrollIntoViewIfNeeded();
await page.screenshot({ path: OUT + '/pr5-banner.png' });
await page.setViewportSize({ width: 1100, height: 900 });
await page.getByPlaceholder('Cari merchant').fill('Purba');
assert.match(await page.getByText(/Menampilkan/).innerText(), /Menampilkan 0 dari 21/);
await page.getByPlaceholder('Cari merchant').fill('');
await page.getByRole('button', { name: 'Muat 3 Bulan Sebelumnya' }).click();
await page.getByText('1 transaksi lebih lama belum dimuat').waitFor();
assert.match(await page.getByText(/Menampilkan/).innerText(), /dari 52 transaksi/);
await page.getByRole('button', { name: 'Muat Semua' }).click();
await page.getByText(/dari 53 transaksi/).waitFor();
assert.equal(await page.getByRole('button', { name: 'Muat Semua' }).count(), 0);
await page.getByPlaceholder('Cari merchant').fill('Purba');
await page.getByText(/Menampilkan 1 dari 53/).waitFor();
await page.getByPlaceholder('Cari merchant').fill('');

step('CSV export is complete even while older history is not loaded');
await page.reload();
await page.getByText('Riwayat').first().waitFor();
await page.getByText('Lihat Semua Transaksi (53)').click();
const csv = fs.readFileSync(await downloadFrom(page, 'Ekspor CSV', 'x.csv'), 'utf8');
assert.equal(csv.trim().split('\r\n').length, 54);
assert.ok(csv.includes('Toko Purba'));

step('A backdated transaction is counted although the live list cannot see it');
await page.getByRole('button', { name: 'Tambah Baru' }).click();
await page.getByPlaceholder('0', { exact: true }).fill('4321');
await page.getByPlaceholder('Contoh: Superindo, Starbucks, PLN').fill('Mundur');
await page.locator('input[type=date]').first().fill('2025-03-03');
await page.locator('button[type=submit]').last().click();
await page.getByText('33 transaksi lebih lama belum dimuat').waitFor();

step('An older transaction can be found and deleted once loaded');
await page.getByRole('button', { name: 'Muat Semua' }).click();
await page.getByText(/dari 54 transaksi/).waitFor();
await page.getByPlaceholder('Cari merchant').fill('Mundur');
await page.getByText(/Menampilkan 1 dari 54/).waitFor();
await page.locator('tbody tr:has(td)').first().locator('button').last().click();
await answerDialog(page);
await page.getByText(/dari 53 transaksi/).waitFor({ timeout: 10000 });
await page.getByPlaceholder('Cari merchant').fill('');

step('The backup holds every transaction');
await page.getByRole('button', { name: 'Anggaran' }).first().click();
const backup = JSON.parse(fs.readFileSync(await downloadFrom(page, 'Unduh Cadangan', 'b5.json')));
assert.equal(backup.transactions.length, 53);
assert.equal(backup.settings.length, 1);

step('Hapus Semua asks for the word, then deletes all history and receipts');
await page.getByRole('button', { name: 'Riwayat' }).first().click();
await page.locator('button[title="Hapus semua transaksi secara permanen"]').click();
const question = await answerDialog(page, { accept: false });
// Without the word typed, the confirm button must stay disabled.
await page.locator('button[title="Hapus semua transaksi secara permanen"]').click();
await page.getByRole('alertdialog').waitFor();
await page.screenshot({ path: OUT + '/dialog-reset.png' });
assert.equal(
  await page.getByRole('alertdialog').getByRole('button', { name: 'Hapus Semua' }).isDisabled(),
  true
);
await answerDialog(page, { accept: false });
assert.match(question, /53 transaksi/);
await page.locator('button[title="Hapus semua transaksi secara permanen"]').click();
await answerDialog(page, { type: 'HAPUS' });
await page.getByText(/dari 0 transaksi/).waitFor({ timeout: 40000 });
assert.equal(await countTransactions(page), 0);
assert.equal(await get(page, 'settings', 'receipt_tua'), null);
assert.equal(await page.getByText('belum dimuat').count(), 0);
await finish(browser, errors);
