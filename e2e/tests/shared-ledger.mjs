// Two accounts on one ledger: who recorded what, the activity log, and private chats.
import {
  chromium,
  openPage,
  goToTab,
  downloadFrom,
  answerDialog,
  tx,
  step,
  finish,
  OUT,
  PHONE,
} from '../helpers.mjs';
import assert from 'assert';
import fs from 'fs';

const PARTNER_EMAIL = 'pasangan@example.com';
const CLEAR_DATABASE_URL =
  'http://127.0.0.1:8080/emulator/v1/projects/demo-fina/databases/fina-e2e/documents';

const browser = await chromium.launch();
const errors = [];

/** Opens the app as Andi, the ledger owner, or as the account with `email`. */
async function signIn(email, viewport) {
  const opened = await openPage(browser, { email, viewport });
  // One list for both accounts: an error on either page fails the test.
  opened.page.on('pageerror', (error) => errors.push(error.message));
  return opened.page;
}

async function addTransaction(page, merchant, amount) {
  await page.getByRole('button', { name: 'Tambah Baru' }).click();
  await page.getByPlaceholder('0', { exact: true }).fill(String(amount));
  await page.getByPlaceholder('Contoh: Superindo, Starbucks, PLN').fill(merchant);
  await page.locator('button[type=submit]').last().click();
  await page.getByPlaceholder('Contoh: Superindo, Starbucks, PLN').waitFor({ state: 'detached' });
}

/** The table row of the transaction whose row contains `text`. */
const row = (page, text) => page.locator('tbody tr:has(td)', { hasText: text });
/** The entry of the activity log that contains `text`. */
const logEntry = (page, text) => page.locator('li', { hasText: text }).first();
const questionBox = (page) => page.getByPlaceholder(/Tanyakan soal keuangan/);

await fetch(CLEAR_DATABASE_URL, { method: 'DELETE' });

step('Sari cannot enter before Andi has opened the ledger once');
const sariTooEarly = await signIn(PARTNER_EMAIL);
await sariTooEarly.getByText('Minta Andi membuka Fina').waitFor({ timeout: 20000 });
await sariTooEarly.close();

step('Andi opens the ledger; a record without a recorder counts as his');
const andi = await signIn();
await goToTab(andi, 'Riwayat');
await andi.evaluate(
  async (transaction) => {
    const { doc, setDoc } = window.__fs;
    const uid = window.__auth.currentUser.uid;
    await setDoc(doc(window.__db, 'users', uid, 'transactions', transaction.id), {
      ...transaction,
      userId: uid,
    });
  },
  tx('lama', 1000)
);
await andi.getByText(/dari 1 transaksi/).waitFor();
assert.match(await andi.locator('tbody tr:has(td)').first().innerText(), /Andi/);
await addTransaction(andi, 'Warung Andi', 2000);

step('Sari sees the same ledger, and each new record shows who recorded it');
const sari = await signIn(PARTNER_EMAIL);
await goToTab(sari, 'Riwayat');
await sari.getByText(/dari 2 transaksi/).waitFor({ timeout: 20000 });
await addTransaction(sari, 'Toko Sari', 3000);
// Andi's open page receives it without a reload.
await andi.getByText(/dari 3 transaksi/).waitFor({ timeout: 8000 });
assert.match(await row(andi, 'Toko Sari').innerText(), /Sari/);
assert.match(await row(andi, 'Warung Andi').innerText(), /Andi/);

step('The list can be narrowed to one recorder');
await andi.getByLabel('Filter pencatat').selectOption('Sari');
await andi.getByText(/Menampilkan 1 dari 3/).waitFor();
await andi.getByLabel('Filter pencatat').selectOption('Andi');
await andi.getByText(/Menampilkan 2 dari 3/).waitFor();
await andi.getByLabel('Filter pencatat').selectOption('all');

step("Sari edits Andi's record: it stays his; she can also delete");
await row(sari, 'Warung Andi').locator('button[title="Edit Transaksi"]').click();
await sari.getByPlaceholder('0', { exact: true }).fill('2500');
await sari.locator('button[type=submit]').last().click();
await row(andi, '2.500').waitFor({ timeout: 8000 });
assert.match(await row(andi, 'Warung Andi').innerText(), /Andi/);
await row(sari, 'Warung lama').locator('button[title="Hapus Transaksi"]').click();
await answerDialog(sari);
await andi.getByText(/dari 2 transaksi/).waitFor({ timeout: 8000 });

step('The activity log names who did what, with the old and new amount');
await andi.getByRole('button', { name: 'Log Aktivitas' }).click();
await andi.getByText(/Menghapus transaksi "Warung lama"/).waitFor();
assert.match(await logEntry(andi, 'Menghapus transaksi').innerText(), /Sari/);
assert.match(await logEntry(andi, 'Mengubah transaksi').innerText(), /Sari/);
assert.match(await logEntry(andi, 'Menambah transaksi "Warung Andi"').innerText(), /Andi/);
await logEntry(andi, 'Mengubah transaksi').locator('summary').click();
await andi.getByText(/Nominal:.*2\.000.*→.*2\.500/).waitFor();
await andi.screenshot({ path: `${OUT}/shared-log.png` });
await andi.getByRole('button', { name: 'Tutup Log' }).click();

step("The rules refuse changing the log and reading the other member's chat");
const refused = await sari.evaluate(async () => {
  const { doc, collection, getDocs, updateDoc, deleteDoc, getDoc } = window.__fs;
  const ownerUid = (await getDoc(doc(window.__db, 'ledger', 'main'))).data().ownerUid;
  const log = await getDocs(collection(window.__db, 'users', ownerUid, 'activity'));
  const firstEntry = log.docs[0].ref;

  /** 'ok' when the database allowed it, otherwise the error code it answered with. */
  const outcome = async (attempt) => {
    try {
      await attempt();
      return 'ok';
    } catch (error) {
      return error.code;
    }
  };
  return {
    editLog: await outcome(() => updateDoc(firstEntry, { summary: 'x' })),
    deleteLog: await outcome(() => deleteDoc(firstEntry)),
    readOwnerChat: await outcome(() =>
      getDoc(doc(window.__db, 'users', ownerUid, 'settings', 'chat'))
    ),
  };
});
assert.deepEqual(refused, {
  editLog: 'permission-denied',
  deleteLog: 'permission-denied',
  readOwnerChat: 'permission-denied',
});

step('Each member has a private chat with Finn');
await goToTab(andi, 'Finn AI');
await questionBox(andi).fill('rahasia andi');
await questionBox(andi).press('Enter');
await andi.getByText('terkendali.').waitFor({ timeout: 8000 });
await goToTab(sari, 'Finn AI');
await questionBox(sari).waitFor();
await sari.waitForTimeout(800);
assert.equal(await sari.getByText('rahasia andi').count(), 0);
await questionBox(sari).fill('rahasia sari');
await questionBox(sari).press('Enter');
await sari.getByText('terkendali.').waitFor({ timeout: 8000 });
await andi.waitForTimeout(800);
assert.equal(await andi.getByText('rahasia sari').count(), 0);

step("A member's backup holds the ledger and only their own chat");
await goToTab(sari, 'Anggaran');
const sariBackup = JSON.parse(
  fs.readFileSync(await downloadFrom(sari, 'Unduh Cadangan', 'n.json'))
);
assert.equal(sariBackup.transactions.length, 2);
assert.ok(sariBackup.settings.some((document) => document.id.startsWith('chat_')));
assert.ok(!sariBackup.settings.some((document) => document.id === 'chat'));
await goToTab(andi, 'Anggaran');
const andiBackupFile = await downloadFrom(andi, 'Unduh Cadangan', 'a.json');
const andiBackup = JSON.parse(fs.readFileSync(andiBackupFile));
assert.ok(andiBackup.settings.some((document) => document.id === 'chat'));

step("Sari can open Andi's backup for restore, and add a category Andi then sees");
await sari.setInputFiles('input[type=file]', andiBackupFile);
await sari.getByText('Pratinjau cadangan').waitFor();
const restoreChoices =
  (await sari.getByText('Tidak ada yang perlu dipulihkan').count()) +
  (await sari.getByRole('button', { name: /Pulihkan/ }).count());
assert.ok(restoreChoices > 0, 'the preview offers to restore or says nothing is needed');
await sari.getByRole('button', { name: 'Batal' }).click();
await sari.getByLabel('Nama kategori baru').fill('Keluarga');
await sari.getByRole('button', { name: 'Tambah', exact: true }).click();
await sari.getByRole('button', { name: 'Ganti nama Keluarga' }).waitFor();
await andi.getByRole('button', { name: 'Ganti nama Keluarga' }).waitFor({ timeout: 8000 });

step('Hapus Semua by Sari empties the ledger, and the log records that she ran it');
await goToTab(sari, 'Riwayat');
await sari.locator('button[title="Hapus semua transaksi secara permanen"]').click();
await answerDialog(sari, { type: 'HAPUS' });
await sari.getByText(/dari 0 transaksi/).waitFor({ timeout: 15000 });
await goToTab(andi, 'Riwayat');
await andi.getByRole('button', { name: 'Log Aktivitas' }).click();
await andi.getByText(/Menjalankan Hapus Semua untuk 2 transaksi/).waitFor();
assert.match(await logEntry(andi, 'Hapus Semua').innerText(), /Sari/);

step('Sari can also sign in on a phone');
const sariPhone = await signIn(PARTNER_EMAIL, PHONE);
await sariPhone.locator('nav button:visible', { hasText: 'Riwayat' }).first().waitFor();
await sariPhone.close();

await finish(browser, errors);
