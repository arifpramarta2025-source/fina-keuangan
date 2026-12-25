// The audit's figures come from the ledger, not from the AI: a fixed ledger gives a fixed score,
// the last full month is audited by default, and the result keeps its date.
import { open, seed, wipe, tx, get, finish, OUT } from '../helpers.mjs';
import assert from 'assert';

const budget = {
  monthlyIncomeTarget: 10_000_000,
  emergencyFundTarget: 24_000_000,
  currentEmergencyFund: 12_000_000,
  needsPercentage: 50,
  wantsPercentage: 30,
  savingsPercentage: 20,
};

const { browser, page, errors } = await open();
await wipe(page);
await seed(
  page,
  [
    tx('gaji', 10_000_000, '2026-10-25', { type: 'income', category: 'Gaji' }),
    tx('sewa', 5_000_000, '2026-10-03', { budgetClassification: 'needs', merchant: 'Sewa' }),
    tx('hobi', 1_000_000, '2026-10-10', { category: 'Hobi', merchant: 'Toko Kamera' }),
    tx('nabung', 2_000_000, '2026-10-26', {
      category: 'Tabungan dan Investasi',
      merchant: 'Reksadana',
      budgetClassification: 'savings',
    }),
    // The running month has spending but no income yet.
    tx('kopi', 25_000, '2026-11-02', { merchant: 'Kopi' }),
  ],
  { budget }
);
await page.reload();
await page.getByRole('button', { name: 'Audit' }).locator('visible=true').first().click();

const period = page.getByLabel('Periode audit');
await period.waitFor();
assert.equal(await period.inputValue(), '2026-10', 'the last full month is the default');

// A month without income cannot be measured against income.
await period.selectOption('2026-11');
await page.getByText(/Belum ada pemasukan tercatat pada November 2026/).waitFor();
assert.ok(await page.getByRole('button', { name: 'Jalankan Audit Baru AI' }).isDisabled());

await period.selectOption('2026-10');
await page.getByRole('button', { name: 'Jalankan Audit Baru AI' }).click();
await page.getByText('Narasi untuk Oktober 2026').waitFor({ timeout: 20_000 });

const text = await page.locator('main').innerText();
// Saving 30, needs 20, wants 15, cash flow 15, emergency fund 2 of 4 months 10: 90 of 100.
assert.match(text, /90\s*\/ 100/);
assert.match(text, /Status: Prima/);
assert.match(text, /Periode: Oktober 2026/);
assert.match(text, /Diaudit: \d{1,2} \w+ 2026/, 'the audit time carries its date');
assert.match(text, /Dana darurat\s*10 \/ 20/);
assert.match(text, /2 Bulan\s*\(Target: 4 Bulan\)/);
assert.match(text, /Tidak ada pos yang menonjol/);

const stored = (await get(page, 'settings', 'audit')).result;
assert.equal(stored.healthScore, 90);
assert.equal(stored.rule50_30_20.needsPercentage, 50);
assert.equal(stored.rule50_30_20.wantsPercentage, 10);
assert.equal(stored.rule50_30_20.savingsPercentage, 20);
assert.match(stored.generatedAt, /^\d{4}-\d{2}-\d{2}T/);
await page.screenshot({ path: `${OUT}/audit.png`, fullPage: true });

await finish(browser, errors);
