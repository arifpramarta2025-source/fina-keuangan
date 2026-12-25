// Backup download, restore preview, overwrite consent, damaged files, and the old-data notice.
import { open, seed, get, del, wipe, tx, step, finish, downloadFrom, OUT } from '../helpers.mjs';
import fs from 'fs';
import assert from 'assert';
const { browser, page, errors } = await open();
await wipe(page);
await seed(
  page,
  [tx('a1', 1000, '2026-11-02', { hasReceiptImage: true }), tx('b1', 2000), tx('c1', 3000)],
  {
    receipt_a1: { image: 'data:image/jpeg;base64,AAAA' },
    budget: {
      needsPercentage: 60,
      wantsPercentage: 20,
      savingsPercentage: 20,
      monthlyIncomeTarget: 9,
      emergencyFundTarget: 0,
      currentEmergencyFund: 0,
    },
  }
);

step('Download a backup');
await page.getByRole('button', { name: 'Anggaran' }).first().click();
const file = await downloadFrom(page, 'Unduh Cadangan', 'backup.json');
const backup = JSON.parse(fs.readFileSync(file));
assert.equal(backup.transactions.length, 3);
assert.equal(backup.settings.length, 2);
await page.getByText('Tersimpan: 3 transaksi dan 1 foto struk').waitFor();

step('Restore after losing data: what exists is not overwritten without consent');
await del(page, 'transactions', 'a1');
await del(page, 'settings', 'receipt_a1');
await seed(page, [tx('b1', 7777)]);
await page.setInputFiles('input[type=file]', file);
await page.getByText('Pratinjau cadangan').waitFor();
await page.screenshot({ path: OUT + '/pr1-preview.png' });
const previewRows = await page.locator('tbody tr').allInnerTexts();
assert.match(previewRows[0], /Transaksi\s+1\s+1\s+1/);
assert.match(previewRows[1], /1\s+1\s+0/);
await page.getByRole('button', { name: 'Pulihkan 2 data' }).click();
await page.getByText('2 data berhasil dipulihkan').waitFor();
assert.equal((await get(page, 'transactions', 'b1')).amount, 7777, 'tidak ditimpa tanpa izin');
assert.equal((await get(page, 'transactions', 'a1')).amount, 1000);
assert.ok((await get(page, 'settings', 'receipt_a1')).image);

step('Restore again with the overwrite box ticked');
await page.setInputFiles('input[type=file]', file);
await page.getByText('Pratinjau cadangan').waitFor();
await page.getByLabel(/Timpa 1 transaksi/).check();
await page.getByRole('button', { name: 'Pulihkan 1 data' }).click();
await page.getByText('1 data berhasil dipulihkan').waitFor();
assert.equal((await get(page, 'transactions', 'b1')).amount, 2000);

step('Nothing is left to restore, and a damaged file is refused');
await page.setInputFiles('input[type=file]', file);
await page.getByRole('button', { name: 'Tidak ada yang perlu dipulihkan' }).waitFor();
await page.getByRole('button', { name: 'Batal' }).click();
fs.writeFileSync(
  OUT + '/bad.json',
  '{"format":"fina-backup","version":1,"transactions":[{"id":"x","data":{}}],"settings":[]}'
);
await page.setInputFiles('input[type=file]', OUT + '/bad.json');
await page.getByText('transaksi x tidak valid').waitFor();
assert.equal(await get(page, 'transactions', 'x'), null);

step('Data an older version left in the browser is announced');
await page.evaluate(() => {
  localStorage.setItem(
    'fina_wpu_transactions_v1',
    JSON.stringify([
      { id: 'tx-1', merchant: 'Kost Eksekutif Bandung', amount: 1 },
      { id: 'zz', merchant: 'Toko', amount: 2 },
    ])
  );
  document.documentElement.classList.add('dark');
});
await page.reload();
await page.getByText('Anggaran').first().waitFor();
await page.getByRole('button', { name: 'Anggaran' }).first().click();
await page.getByText('2 transaksi lama, 1 di antaranya data contoh').waitFor();
await page.evaluate(() => localStorage.removeItem('fina_wpu_transactions_v1'));
await wipe(page);
await finish(browser, errors);
