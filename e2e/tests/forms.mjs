// Manual, Catat AI and Scan Struk share one form; dates and receipt notes are read correctly.
import { chromium, openPage, wipe, step, finish, OUT, FIXTURES, PHONE } from '../helpers.mjs';
import assert from 'assert';

const browser = await chromium.launch();
const { page, errors } = await openPage(browser, { viewport: PHONE });

const waitForApp = () =>
  page.locator('nav button:visible', { hasText: 'Dashboard' }).first().waitFor();
await waitForApp();
await wipe(page);

/** A date of the browser's own clock as YYYY-MM-DD, `daysAgo` days back. */
const browserDate = (daysAgo) =>
  page.evaluate((daysAgo) => {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    const twoDigits = (value) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
  }, daysAgo);
const today = await browserDate(0);
const yesterday = await browserDate(1);

/** Opens the round "+" button and picks one of its three ways to record. */
const openQuickEntry = async (name) => {
  await page.locator('div.fixed.bottom-20 button:visible').last().click();
  await page.waitForTimeout(250);
  await page.locator('div.fixed.bottom-20 button:visible', { hasText: name }).first().click();
};

/** The labels of the open form, top to bottom. All three forms must list the same ones. */
const fieldLabels = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('.fixed.inset-0 label')]
      .map((label) => label.textContent.trim())
      .filter((text) => !/Tulis Transaksi/.test(text))
  );

const amount = page.locator('#tx-amount');
const date = page.locator('#tx-date');

step('Manual: the amount groups thousands while typing');
await openQuickEntry('Manual');
await amount.waitFor();
await amount.pressSequentially('1250000');
assert.equal(await amount.inputValue(), '1.250.000');
// A digit typed in the middle goes where the caret is.
await amount.evaluate((input) => input.setSelectionRange(1, 1));
await page.keyboard.type('9');
assert.equal(await amount.inputValue(), '19.250.000');
await page.keyboard.type('8');
assert.equal(await amount.inputValue(), '198.250.000', 'caret stays in place');
await page.keyboard.press('ArrowUp');
assert.equal(await amount.inputValue(), '198.251.000');
const manualLabels = await fieldLabels();
await page.screenshot({ path: `${OUT}/form-manual.png`, fullPage: false });
await page.keyboard.press('Escape');
await page.reload();
await waitForApp();

step('Catat AI: "kemarin" in the sentence wins over the date the AI answers with');
await openQuickEntry('Catat AI');
await page.locator('textarea').fill('beli kopi kenangan 25rb kemarin pakai qris');
await page.getByRole('button', { name: 'Ekstrak Data Transaksi' }).click();
await amount.waitFor();
const smartLabels = await fieldLabels();
assert.equal(await date.inputValue(), yesterday, 'Catat AI harus memakai kemarin');
assert.equal(await page.getByText('Tanggal tidak disebut').count(), 0);
await page.screenshot({ path: `${OUT}/form-smart.png` });

step('Catat AI: without a date the form uses today and says so');
await page.locator('textarea').fill('beli kopi 25rb pakai qris');
await page.getByRole('button', { name: 'Ekstrak Data Transaksi' }).click();
await page.getByText('Tanggal tidak disebut, jadi memakai hari ini.').waitFor();
assert.equal(await date.inputValue(), today);
await page.locator('#tx-notes').fill('catatan dari AI');
await page.getByRole('button', { name: 'Simpan ke Riwayat Transaksi' }).click();
await amount.waitFor({ state: 'detached' });
await page.reload();
await waitForApp();

step('Scan Struk: the printed date and total are read, and notes are saved');
await openQuickEntry('Scan Struk');
await page.setInputFiles('.fixed.inset-0 input[type=file] >> nth=0', FIXTURES + '/struk.png');
await amount.waitFor({ timeout: 15000 });
const receiptLabels = await fieldLabels();
assert.equal(await date.inputValue(), '2026-11-03', 'tanggal struk');
assert.equal(await amount.inputValue(), '48.500');
await page.locator('#tx-notes').fill('Belanja bulanan rumah');
await page.screenshot({ path: `${OUT}/form-receipt.png` });
await page
  .locator('.fixed.inset-0 button', { hasText: /Simpan/ })
  .last()
  .click();
await amount.waitFor({ state: 'detached' });
await page.waitForTimeout(600);

const saved = await page.evaluate(async () => {
  const { collection, getDocs } = window.__fs;
  const uid = window.__auth.currentUser.uid;
  const snapshot = await getDocs(collection(window.__db, 'users', uid, 'transactions'));
  return snapshot.docs.map((document) => document.data());
});
const fromReceipt = saved.find((transaction) => transaction.merchant === 'Indomaret');
assert.equal(fromReceipt.notes, 'Belanja bulanan rumah');
assert.equal(fromReceipt.date, '2026-11-03');
assert.equal(saved.find((transaction) => transaction.notes === 'catatan dari AI').date, today);

step('Scan Struk: a receipt without a readable date says so');
await page.reload();
await waitForApp();
await openQuickEntry('Scan Struk');
await page.setInputFiles('.fixed.inset-0 input[type=file] >> nth=0', FIXTURES + '/struk.png');
await amount.waitFor({ timeout: 15000 });
await page.getByText('Tanggal tidak terbaca di struk').waitFor();

step('All three forms show the same fields in the same order');
assert.deepEqual(manualLabels, smartLabels);
assert.deepEqual(manualLabels, receiptLabels);

await wipe(page);
await finish(browser, errors);
