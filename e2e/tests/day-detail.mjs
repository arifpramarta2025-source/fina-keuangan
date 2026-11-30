// A day heading opens that day's page. Catat AI, Scan Struk and Manual started from there
// save on that date without asking for it.
import { open, seed, wipe, tx, OUT, FIXTURES } from '../helpers.mjs';
import assert from 'assert';

const { b, p, errs } = await open();
await wipe(p);
await seed(p, [
  tx('a1', 2000, '2026-11-27', { merchant: 'Parkir Badminton', category: 'Transportasi' }),
  tx('a2', 60000, '2026-11-27', { merchant: 'Paket Internet', category: 'Komunikasi' }),
  tx('b1', 1800000, '2026-11-26', { merchant: 'Sewa Kontrakan' }),
]);
await p.reload();

const savedOn = (merchant) =>
  p.evaluate(async (merchant) => {
    const { collection, getDocs } = window.__fs;
    const uid = window.__auth.currentUser.uid;
    const all = await getDocs(collection(window.__db, 'users', uid, 'transactions'));
    const found = all.docs.map((d) => d.data()).find((d) => d.merchant === merchant);
    return found ? { date: found.date, type: found.type, amount: found.amount } : null;
  }, merchant);

// Phone
await p.setViewportSize({ width: 390, height: 844 });
await p.locator('nav button:visible', { hasText: 'Riwayat' }).first().click();
await p.getByText(/dari 3 transaksi/).waitFor();
await p.getByRole('button', { name: 'Buka rincian Jumat, 27 Nov 2026' }).click();

const day = p.getByRole('dialog', { name: 'Jumat, 27 Nov 2026' });
await day.waitFor();
let text = await day.innerText();
assert.match(text, /Pemasukan\s+Rp\s?0/);
assert.match(text, /Pengeluaran\s+Rp\s?62\.000/);
assert.match(text, /Saldo\s+-Rp\s?62\.000/);
assert.match(text, /Parkir Badminton/);
assert.match(text, /Paket Internet/);
assert.doesNotMatch(text, /Sewa Kontrakan/, 'hanya transaksi tanggal itu');
await p.screenshot({ path: `${OUT}/day-phone.png` });

const pad = (n) => String(n).padStart(2, '0');
const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const now = new Date();
const today = localDate(now);
const yesterday = localDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
const forTheDay = () => p.getByText('Untuk Jumat, 27 Nov 2026').waitFor();
const gone = () => p.getByText('Untuk Jumat, 27 Nov 2026').waitFor({ state: 'detached' });

// 1. Manual: the date is already filled in; switching to income keeps it.
await day.getByRole('button', { name: 'Manual' }).click();
await forTheDay();
assert.equal(await p.locator('#tx-date').inputValue(), '2026-11-27');
await p.getByRole('button', { name: 'Pemasukan', exact: true }).last().click();
assert.equal(await p.locator('#tx-date').inputValue(), '2026-11-27');
await p.getByPlaceholder('0', { exact: true }).fill('150000');
await p.locator('#tx-merchant').fill('Honor Les');
await p.locator('button[type=submit]').last().click();
await gone();

// The day page stays open and now shows it.
await day.getByText('Honor Les').waitFor();
text = await day.innerText();
assert.match(text, /Pemasukan\s+Rp\s?150\.000/);
assert.match(text, /Saldo\s+Rp\s?88\.000/);
assert.deepEqual(await savedOn('Honor Les'), {
  date: '2026-11-27',
  type: 'income',
  amount: 150000,
});

// 2. Catat AI: a sentence without a date is saved on the chosen day, even though the AI
// answers with today's date.
await day.getByRole('button', { name: 'Catat AI' }).click();
await forTheDay();
await p.locator('textarea').fill('beli kopi 25rb pakai qris');
await p.getByRole('button', { name: 'Ekstrak Data Transaksi' }).click();
await p.locator('#tx-amount').waitFor();
assert.equal(await p.locator('#tx-date').inputValue(), '2026-11-27');
assert.equal(await p.getByText('Tanggal tidak disebut').count(), 0);
await p.screenshot({ path: `${OUT}/day-ai.png` });
await p.getByRole('button', { name: 'Simpan ke Riwayat Transaksi' }).click();
await gone();
await day.getByText('Kopi Kenangan').waitFor();
assert.deepEqual(await savedOn('Kopi Kenangan'), {
  date: '2026-11-27',
  type: 'expense',
  amount: 25000,
});

// A date named in the sentence still wins, with a note saying so.
await day.getByRole('button', { name: 'Catat AI' }).click();
await forTheDay();
await p.locator('textarea').fill('beli kopi 25rb kemarin pakai qris');
await p.getByRole('button', { name: 'Ekstrak Data Transaksi' }).click();
await p.locator('#tx-amount').waitFor();
assert.equal(await p.locator('#tx-date').inputValue(), yesterday);
await p.getByText(/Kalimat menyebut .*, jadi tanggal itu yang dipakai\./).waitFor();
await p.getByRole('button', { name: 'Tutup', exact: true }).click();
await gone();

// 3. Scan Struk: saved on the chosen day; a different printed date is pointed out.
await day.getByRole('button', { name: 'Scan Struk' }).click();
await forTheDay();
await p.setInputFiles('.fixed.inset-0 input[type=file] >> nth=0', FIXTURES + '/struk.png');
await p.locator('#tx-amount').waitFor({ timeout: 15000 });
assert.equal(await p.locator('#tx-date').inputValue(), '2026-11-27');
await p
  .getByText(/Struk bertanggal Selasa, 3 Nov 2026, tapi disimpan di tanggal yang dipilih/)
  .waitFor();
await p.screenshot({ path: `${OUT}/day-receipt.png` });
await p
  .locator('.fixed.inset-0 button', { hasText: /Simpan/ })
  .last()
  .click();
await gone();
await day.getByText('Indomaret').waitFor();
assert.deepEqual(await savedOn('Indomaret'), {
  date: '2026-11-27',
  type: 'expense',
  amount: 48500,
});
text = await day.innerText();
assert.match(text, /Pengeluaran\s+Rp\s?135\.500/);
assert.match(text, /Saldo\s+Rp\s?14\.500/);
await p.screenshot({ path: `${OUT}/day-phone-after.png` });

// Editing from the day page keeps the transaction's own date.
await day.getByRole('button', { name: 'Edit Paket Internet' }).click();
await p.getByText('Edit Transaksi').waitFor();
assert.equal(await p.locator('#tx-date').inputValue(), '2026-11-27');
await p.getByRole('button', { name: 'Tutup', exact: true }).click();
await p.getByText('Edit Transaksi').waitFor({ state: 'detached' });

// Back to the list; a plain "Tambah Baru" afterwards starts on today again.
await day.getByRole('button', { name: 'Kembali ke riwayat' }).click();
await day.waitFor({ state: 'detached' });
await p.getByRole('button', { name: 'Tambah Baru' }).click();
assert.equal(await p.locator('#tx-date').inputValue(), today);
assert.equal(await p.getByText(/^Untuk /).count(), 0);
await p.getByRole('button', { name: 'Tutup', exact: true }).click();

// Desktop: the heading row in the table opens the same page.
await p.setViewportSize({ width: 1280, height: 900 });
await p.locator('nav button:visible', { hasText: 'Riwayat' }).first().click();
await p.locator('table:visible th[scope=rowgroup] button').first().waitFor();
await p.getByRole('button', { name: 'Buka rincian Kamis, 26 Nov 2026' }).click();
await p.getByRole('dialog', { name: 'Kamis, 26 Nov 2026' }).getByText('Sewa Kontrakan').waitFor();
await p.screenshot({ path: `${OUT}/day-desktop.png` });

assert.deepEqual(errs, []);
await b.close();
console.log('day detail ok');
