// Importing transactions an older version left in the browser, without duplicates.
import {
  open,
  seed,
  get,
  wipe,
  tx,
  step,
  finish,
  countTransactions,
  answerDialog,
} from '../helpers.mjs';
import assert from 'assert';
const { browser, page, errors } = await open();
await wipe(page);
await seed(page, [tx('ada', 25000, '2025-01-05', { merchant: 'Warung' })]);
await page.evaluate(() => {
  localStorage.setItem(
    'fina_wpu_transactions_v1',
    JSON.stringify([
      {
        id: 'tx-1',
        type: 'income',
        amount: 16500000,
        date: '2026-11-01',
        merchant: 'PT Solusi Teknologi Indonesia',
      },
      { id: 'o1', type: 'expense', amount: 25000, date: '2025-01-05', merchant: 'warung' },
      {
        id: 'o2',
        type: 'expense',
        amount: 9000,
        date: '2025-01-06',
        merchant: 'Toko',
        receiptImage: 'data:image/jpeg;base64,AA',
      },
    ])
  );
  localStorage.setItem(
    'fina_wpu_budget_v1',
    JSON.stringify({
      monthlyIncomeTarget: 1,
      emergencyFundTarget: 2,
      currentEmergencyFund: 3,
      needsPercentage: 50,
      wantsPercentage: 30,
      savingsPercentage: 20,
    })
  );
});
await page.reload();
await page.getByText('Anggaran').first().waitFor();

step('The old data is found and checked for duplicates before importing');
await page.getByRole('button', { name: 'Anggaran' }).first().click();
await page.getByText('3 transaksi lama, 1 di antaranya data contoh').waitFor();
await page.getByRole('button', { name: 'Periksa Duplikasi' }).click();
await page.getByText('1 transaksi akan diimpor').waitFor();
assert.equal(
  await page.getByRole('button', { name: 'Hapus Data Lama dari Browser' }).count(),
  0,
  'hapus disembunyikan sebelum impor'
);

step('Import skips the sample row and the duplicate, and keeps the old copy');
await page.getByRole('button', { name: 'Impor 3 Data' }).click();
await page.getByText('1 transaksi lama berhasil diimpor').waitFor();
await page.getByText('0 transaksi akan diimpor').waitFor();
assert.equal(
  await page.evaluate(() => !!localStorage.getItem('fina_wpu_transactions_v1')),
  true,
  'belum dihapus tanpa konfirmasi'
);
assert.equal((await get(page, 'settings', 'budget')).monthlyIncomeTarget, 1);
assert.equal(await countTransactions(page), 2);

step('The old copy is removed only after the owner confirms');
await page.getByRole('button', { name: 'Hapus Data Lama dari Browser' }).click();
await answerDialog(page, { accept: false });
assert.equal(
  await page.evaluate(() => !!localStorage.getItem('fina_wpu_transactions_v1')),
  true,
  'batal = tetap'
);
await page.getByRole('button', { name: 'Hapus Data Lama dari Browser' }).click();
await answerDialog(page);
await page.getByText('Data lama sudah dihapus').waitFor();
assert.equal(await page.evaluate(() => localStorage.getItem('fina_wpu_transactions_v1')), null);
await wipe(page);
await finish(browser, errors);
