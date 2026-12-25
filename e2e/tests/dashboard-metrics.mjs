// Dashboard figures stay sane before payday, follow the owner's targets, and compare days fairly.
import { open, seed, wipe, tx, finish, OUT, TODAY } from '../helpers.mjs';
import assert from 'assert';

// Months are taken from the clock the browser is given, not from this machine's clock.
const thisMonth = TODAY.slice(0, 7);
const [year, month] = thisMonth.split('-').map(Number);
const before = new Date(year, month - 2, 1);
const lastMonth = `${before.getFullYear()}-${String(before.getMonth() + 1).padStart(2, '0')}`;

const budget = {
  monthlyIncomeTarget: 10_000_000,
  emergencyFundTarget: 30_000_000,
  currentEmergencyFund: 12_000_000,
  needsPercentage: 60,
  wantsPercentage: 15,
  savingsPercentage: 25,
};

const { browser, page, errors } = await open();
await wipe(page);

// Before payday: spending this month, no income yet.
await seed(
  page,
  [
    tx('small', 20_000, `${thisMonth}-01`, { budgetClassification: 'needs' }),
    tx('large', 480_000, `${thisMonth}-02`, { budgetClassification: 'needs' }),
    tx('rent', 3_000_000, `${lastMonth}-05`, { budgetClassification: 'needs' }),
    tx('invest', 2_000_000, `${lastMonth}-06`, { budgetClassification: 'savings' }),
  ],
  { budget }
);
await page.reload();
await page.getByText('Alokasi Aturan Keuangan').waitFor({ timeout: 30_000 });

let text = await page.locator('main').innerText();
assert.match(text, /Belum ada pemasukan bulan ini/);
assert.match(text, /dihitung dari target pemasukan bulanan/);
assert.match(text, /5%\s*\(Target 60%\)/, 'Rp500 ribu of the Rp10 juta target is 5%');
assert.match(text, /\(Target 15%\)/);
assert.match(text, /\(Target 25%\)/);
assert.doesNotMatch(text, /\d{4,}%/, 'no runaway percentage');
// Rp12 juta over last month's Rp3 juta of living costs; the Rp2 juta invested is not a cost.
assert.match(text, /Menutup ~4[.,]0 bulan biaya hidup \(rata-rata 1 bulan terakhir\)/);

// The Rp20 ribu day must draw a far shorter bar than the Rp480 ribu day.
const widths = await page.evaluate(() =>
  [
    ...document.querySelectorAll('button[title^="Klik untuk melihat rincian transaksi tanggal"]'),
  ].map((row) => {
    const bar = row.querySelector('.bg-rose-400');
    return bar.getBoundingClientRect().width / bar.parentElement.getBoundingClientRect().width;
  })
);
assert.equal(widths.length, 2);
assert.ok(widths[0] < 0.1 && widths[1] > 0.95, `bar widths ${widths}`);
await page.screenshot({ path: `${OUT}/dashboard-before-payday.png`, fullPage: true });

// After payday the shares are measured against real income.
await seed(page, [
  tx('salary', 8_000_000, `${thisMonth}-03`, {
    type: 'income',
    category: 'Gaji',
    budgetClassification: 'savings',
  }),
  tx('save', 2_000_000, `${thisMonth}-03`, {
    category: 'Tabungan dan Investasi',
    budgetClassification: 'savings',
  }),
]);
await page.reload();
await page.getByText('Dihitung dari pemasukan bulan ini').waitFor({ timeout: 30_000 });
text = await page.locator('main').innerText();
assert.match(text, /6%\s*\(Target 60%\)/);
assert.match(text, /25%\s*\(Target 25%\)/);
// Rp5,5 juta unspent plus Rp2 juta set aside, out of Rp8 juta.
assert.match(text, /Tingkat tabungan 93[.,]8%/);
await page.screenshot({ path: `${OUT}/dashboard-after-payday.png`, fullPage: true });

// The header names the month and compares it with the same days of the month before.
const hero = page
  .locator('main h1')
  .locator('xpath=ancestor::div[contains(@class,"rounded-2xl")][1]');
assert.match(await hero.innerText(), /Bulan berjalan/);
assert.equal(await page.locator('main h1').innerText(), 'November 2026');
assert.match(
  await page.getByLabel('Perbandingan Pengeluaran').innerText(),
  /Turun 50%\s*dari Rp\s?5\.000\.000/
);
assert.match(await page.getByLabel('Perbandingan Pemasukan').innerText(), /Sebelumnya nol/);
assert.match(
  await hero.innerText(),
  /Dibandingkan dengan 1–30 Oktober 2026, rentang hari yang sama/
);

// An earlier month can be opened; the balance in the navbar stays on the running month.
// Recording began in October, so September is not offered even though it is loaded.
const picker = page.getByLabel('Bulan dashboard');
assert.deepEqual(await picker.locator('option').allInnerTexts(), ['November 2026', 'Oktober 2026']);
await picker.selectOption('2026-10');
assert.equal(await page.locator('main h1').innerText(), 'Oktober 2026');
text = await page.locator('main').innerText();
assert.match(text, /Bulan penuh/);
assert.match(text, /Belum ada pemasukan Oktober 2026/);
assert.match(text, /Arus Kas Bersih \(Oktober 2026\)/);
assert.match(text, /-Rp\s?5\.000\.000/);
assert.match(text, /Ini bulan pertama pencatatan, jadi belum ada pembanding\./);
await page.screenshot({ path: `${OUT}/dashboard-october.png`, fullPage: true });
await picker.selectOption('2026-11');
await page.getByText('Dihitung dari pemasukan bulan ini').waitFor();

// Monthly trend: the loaded months first, a year once older history is asked for.
const trendRows = () => page.locator('li[aria-label^="Tren "]');
assert.equal(await trendRows().count(), 2, 'no row for the month before recording began');
assert.match(await page.getByLabel(`Tren Nov 2026`).innerText(), /\(berjalan\)/);
assert.match(await page.getByLabel('Tren Okt 2026').innerText(), /Bersih -Rp\s?5\.000\.000/);
assert.equal(await page.getByRole('button', { name: 'Muat sampai 12 bulan' }).count(), 0);

await seed(page, [
  tx('lama', 700_000, '2026-04-10', { budgetClassification: 'needs' }),
  tx('purba', 900_000, '2024-01-10', { budgetClassification: 'needs' }),
]);
await page.reload();
// Older records now exist but are not read, so September may hide spending: it is offered,
// and no comparison is drawn against the unread August.
await page.getByLabel('Tren Sep 2026').waitFor({ timeout: 30_000 });
await picker.selectOption('2026-09');
await page.getByText('Bulan sebelumnya belum dimuat, jadi belum ada pembanding.').waitFor();
await picker.selectOption('2026-11');
await page.getByRole('button', { name: 'Muat sampai 12 bulan' }).click();
await page.getByLabel('Tren Apr 2026').waitFor({ timeout: 30_000 });
assert.equal(await trendRows().count(), 12);
assert.match(await page.getByLabel('Tren Apr 2026').innerText(), /-Rp\s?700\.000/);
assert.equal(await page.getByRole('button', { name: 'Muat sampai 12 bulan' }).count(), 0);
await page.screenshot({ path: `${OUT}/dashboard-trend.png`, fullPage: true });

await finish(browser, errors);
