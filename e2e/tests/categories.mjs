// Adding, hiding and renaming categories, including the bulk rename of old transactions.
import { open, seed, get, wipe, tx, step, finish, downloadFrom, OUT } from '../helpers.mjs';
import assert from 'assert';
import fs from 'fs';
const { browser, context, page, errors } = await open();
await wipe(page);
await seed(page, [
  tx('j1', 1000, '2026-11-02', { category: 'Jajan', subCategory: 'Minuman Ringan' }),
  tx('j2', 2000, '2026-10-02', { category: 'Jajan' }),
  tx('jOld', 3000, '2024-05-05', { category: 'Jajan', subCategory: 'Minuman Ringan' }),
  tx('h1', 4000, '2026-11-01', { category: 'Hobi' }),
  tx('inc', 5000, '2026-11-01', { type: 'income', category: 'Investasi' }),
  tx('exp', 6000, '2026-11-01', { category: 'Tabungan dan Investasi' }),
]);
await page.reload();
await page.getByRole('button', { name: 'Anggaran' }).first().click();
await page.getByRole('heading', { name: 'Kategori' }).waitFor();

step('Add a category; the same name again is refused');
await page.getByLabel('Nama kategori baru').fill('Olahraga');
await page.getByRole('button', { name: 'Tambah', exact: true }).click();
await page.getByRole('button', { name: 'Ganti nama Olahraga' }).waitFor();
await page.getByLabel('Nama kategori baru').fill('olahraga');
await page.getByRole('button', { name: 'Tambah', exact: true }).click();
await page.getByText('"olahraga" sudah ada').waitFor();
await page.getByLabel('Nama kategori baru').fill('');

step('The fallback category cannot be hidden, another one can');
assert.equal(await page.getByRole('button', { name: 'Sembunyikan Lain-lain Primer' }).count(), 0);
await page.getByRole('button', { name: 'Sembunyikan Hobi' }).click();
await page.getByRole('button', { name: 'Munculkan Hobi' }).waitFor();

step('Add a subcategory');
await page
  .getByRole('button', { name: /^Olahraga/ })
  .first()
  .click();
await page.getByLabel('Subkategori baru untuk Olahraga').fill('Lari');
await page.getByRole('button', { name: 'Tambah subkategori ke Olahraga' }).click();
await page.getByRole('button', { name: 'Ganti nama Lari' }).waitFor();

step('The transaction form offers the new category and not the hidden one');
await page.getByRole('button', { name: 'Riwayat' }).first().click();
await page.getByRole('button', { name: 'Tambah Baru' }).click();
const categoryOptions = () => page.locator('form select').first().locator('option').allInnerTexts();
let options = await categoryOptions();
assert.ok(options.includes('Olahraga'));
assert.ok(!options.includes('Hobi'));
await page.locator('form select').first().selectOption('Olahraga');
assert.ok(
  (await page.locator('form select').nth(1).locator('option').allInnerTexts()).includes('Lari') ||
    (await page.locator('form select option').allInnerTexts()).includes('Lari')
);
await page.keyboard.press('Escape');
await page.reload();
await page.getByRole('button', { name: 'Riwayat' }).first().click();
// A transaction that already uses the hidden category keeps it when edited.
await page.getByPlaceholder('Cari merchant').fill('Warung h1');
await page
  .locator('table tbody tr:has(td)')
  .first()
  .locator('button[title="Edit Transaksi"]')
  .click();
options = await categoryOptions();
assert.ok(options.includes('Hobi'), 'kategori tersembunyi tetap terpilih saat edit');
await page.reload();

step('A rename that fails offline changes nothing');
await page.getByRole('button', { name: 'Anggaran' }).first().click();
await page.getByRole('button', { name: 'Ganti nama Jajan' }).click();
await page.getByLabel('Nama baru untuk Jajan').fill('Camilan');
await page.getByRole('button', { name: 'Lanjut' }).click();
await page.getByText('3 transaksi akan diubah dari "Jajan" ke "Camilan"').waitFor();
assert.equal(
  (await get(page, 'transactions', 'jOld')).category,
  'Jajan',
  'belum berubah sebelum Terapkan'
);
await page.setViewportSize({ width: 390, height: 844 });
await page.getByText('3 transaksi akan diubah').scrollIntoViewIfNeeded();
await page.screenshot({ path: OUT + '/cat-preview.png' });
await page.setViewportSize({ width: 1100, height: 900 });
await context.setOffline(true);
await page.getByRole('button', { name: 'Terapkan' }).click();
await page
  .getByText(/offline/)
  .first()
  .waitFor();
await context.setOffline(false);
await page.waitForTimeout(1500);
assert.equal((await get(page, 'transactions', 'j1')).category, 'Jajan');
assert.ok(
  (await get(page, 'settings', 'categories')).expense.some((entry) => entry.name === 'Jajan')
);

step('A rename rewrites old transactions, including history that is not loaded');
await page.getByRole('button', { name: 'Ganti nama Jajan' }).click();
await page.getByLabel('Nama baru untuk Jajan').fill('Camilan');
await page.getByRole('button', { name: 'Lanjut' }).click();
await page.getByRole('button', { name: 'Terapkan' }).click();
await page.getByText('3 transaksi ikut diperbarui').waitFor();
for (const id of ['j1', 'j2', 'jOld'])
  assert.equal((await get(page, 'transactions', id)).category, 'Camilan');
assert.equal((await get(page, 'transactions', 'h1')).category, 'Hobi');
const savedConfig = await get(page, 'settings', 'categories');
const renamed = savedConfig.expense.find((entry) => entry.name === 'Camilan');
assert.deepEqual(renamed.aliases, ['Jajan']);
assert.ok(renamed.color);

step('Rename a subcategory');
await page
  .getByRole('button', { name: /^Camilan/ })
  .first()
  .click();
await page.getByRole('button', { name: 'Ganti nama Minuman Ringan' }).click();
await page.getByLabel('Nama baru untuk Minuman Ringan').fill('Kopi');
await page.getByRole('button', { name: 'Lanjut' }).click();
await page.getByText('2 transaksi akan diubah').waitFor();
await page.getByRole('button', { name: 'Terapkan' }).click();
await page.getByText('2 transaksi ikut diperbarui').waitFor();
assert.equal((await get(page, 'transactions', 'jOld')).subCategory, 'Kopi');

step('A rename without transactions skips the preview; income and expense stay apart');
await page.getByRole('tab', { name: 'Pemasukan' }).click();
await page.getByRole('button', { name: 'Ganti nama Penjualan' }).click();
await page.getByLabel('Nama baru untuk Penjualan').fill('Jualan');
await page.getByRole('button', { name: 'Lanjut' }).click();
await page.getByText('0 transaksi ikut diperbarui').waitFor();
await page.getByRole('button', { name: 'Ganti nama Investasi' }).click();
await page.getByLabel('Nama baru untuk Investasi').fill('Hasil Investasi');
await page.getByRole('button', { name: 'Lanjut' }).click();
await page.getByText('1 transaksi akan diubah').waitFor();
await page.getByRole('button', { name: 'Terapkan' }).click();
await page.getByText('1 transaksi ikut diperbarui').waitFor();
assert.equal((await get(page, 'transactions', 'inc')).category, 'Hasil Investasi');
assert.equal((await get(page, 'transactions', 'exp')).category, 'Tabungan dan Investasi');

step('Categories are in the backup and survive a reload');
const backupFile = await downloadFrom(page, 'Unduh Cadangan', 'c.json');
const backup = JSON.parse(fs.readFileSync(backupFile));
assert.ok(backup.settings.some((document) => document.id === 'categories'));
await page.reload();
await page.getByRole('button', { name: 'Anggaran' }).first().click();
await page.getByRole('button', { name: 'Ganti nama Camilan' }).waitFor();

// Leave no custom category list behind for the next test.
await page.evaluate(() =>
  window.__fs.deleteDoc(
    window.__fs.doc(window.__db, 'users', window.__auth.currentUser.uid, 'settings', 'categories')
  )
);
await wipe(page);
await finish(browser, errors);
