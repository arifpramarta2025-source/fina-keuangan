// A day heading opens that day's page; adding from there saves on that date without asking.
import { open, seed, wipe, tx, OUT } from '../helpers.mjs';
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

// Add an income from the day page: the date is already filled in.
await day.getByRole('button', { name: 'Pemasukan' }).click();
await p.getByText('Untuk Jumat, 27 Nov 2026').waitFor();
assert.equal(await p.locator('#tx-date').inputValue(), '2026-11-27');
await p.screenshot({ path: `${OUT}/day-form.png` });
assert.match(
  await p.getByRole('button', { name: 'Pemasukan', exact: true }).last().getAttribute('class'),
  /bg-white/,
  'tipe Pemasukan sudah terpilih'
);
await p.getByPlaceholder('0', { exact: true }).fill('150000');
await p.locator('#tx-merchant').fill('Honor Les');
await p.locator('button[type=submit]').last().click();
await p.getByText('Untuk Jumat, 27 Nov 2026').waitFor({ state: 'detached' });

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

// An expense from the day page starts as an expense on the same date.
await day.getByRole('button', { name: 'Pengeluaran' }).click();
await p.getByText('Untuk Jumat, 27 Nov 2026').waitFor();
assert.equal(await p.locator('#tx-date').inputValue(), '2026-11-27');
await p.getByPlaceholder('0', { exact: true }).fill('11000');
await p.locator('#tx-merchant').fill('Patungan Badminton');
await p.locator('button[type=submit]').last().click();
await day.getByText('Patungan Badminton').waitFor();
assert.deepEqual(await savedOn('Patungan Badminton'), {
  date: '2026-11-27',
  type: 'expense',
  amount: 11000,
});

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
const pad = (n) => String(n).padStart(2, '0');
const now = new Date();
const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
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
