import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// Resolved through require so a globally installed Playwright works too.
export const { chromium } = createRequire(import.meta.url)('playwright');

export const APP_URL = 'http://localhost:5199/';
export const OUT = fileURLToPath(new URL('./.out', import.meta.url));
export const FIXTURES = fileURLToPath(new URL('./fixtures', import.meta.url));
fs.mkdirSync(OUT, { recursive: true });

/**
 * The day the browser believes it is. Test data carries fixed dates around November 2026, and
 * the app only loads the last three months, so with the real clock those tests would start
 * failing as the months pass. Time still runs from this moment; only the starting point is set.
 */
export const TODAY = '2026-11-30';
const TEST_NOW = new Date(`${TODAY}T03:00:00Z`); // 10:00 in Jakarta, the same day in UTC

export const PHONE = { width: 390, height: 844 };
export const DESKTOP = { width: 1100, height: 900 };

let currentStep = 'setup';

/**
 * Names the part of a test that starts here. The name is printed, and when the test stops
 * with an error the last name printed says where it broke.
 */
export function step(name) {
  currentStep = name;
  console.log(`  - ${name}`);
}

process.on('uncaughtException', (error) => {
  console.error(`\nFailed during step: ${currentStep}`);
  console.error(error);
  process.exit(1);
});

/**
 * Opens the app in a new window of `browser` and waits until it is signed in.
 * - viewport: window size, DESKTOP unless given
 * - email: signs in as this account instead of the ledger owner
 * - initScript: code the page runs before the app, used to fake browser features
 * - pinClock: makes the page believe today is TODAY
 */
export async function openPage(
  browser,
  { viewport = DESKTOP, email, initScript, pinClock = false, contextOptions = {} } = {}
) {
  const context = await browser.newContext({ acceptDownloads: true, viewport, ...contextOptions });
  if (pinClock) await context.clock.install({ time: TEST_NOW });
  if (initScript) await context.addInitScript(initScript);
  if (email) {
    await context.addInitScript((value) => localStorage.setItem('e2e_email', value), email);
  }

  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto(APP_URL);
  await page.waitForFunction(() => window.__auth?.currentUser, null, { timeout: 60_000 });
  return { context, page, errors };
}

/** Opens the app as the ledger owner, on TODAY, and waits until its data is loaded. */
export async function open(contextOptions = {}) {
  const browser = await chromium.launch();
  const opened = await openPage(browser, { pinClock: true, contextOptions });
  await opened.page.getByText('Anggaran').first().waitFor({ timeout: 30_000 });
  return { browser, ...opened };
}

/** Ends a test: the page must not have thrown, then the browser closes. */
export async function finish(browser, errors = []) {
  if (errors.length > 0) throw new Error(`The page threw errors: ${errors.join(' | ')}`);
  await browser.close();
}

/** Opens a tab from the navigation, on the desktop bar or the phone's bottom bar. */
export async function goToTab(page, name) {
  await page.getByRole('button', { name }).locator('visible=true').first().click();
}

/** Clicks the button that starts a download and saves the file under OUT. Returns its path. */
export async function downloadFrom(page, buttonName, fileName) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: buttonName }).click(),
  ]);
  const file = `${OUT}/${fileName}`;
  await download.saveAs(file);
  return file;
}

/** How many transactions the signed-in account has in the database. */
export function countTransactions(page) {
  return page.evaluate(async () => {
    const { collection, getDocs } = window.__fs;
    const uid = window.__auth.currentUser.uid;
    return (await getDocs(collection(window.__db, 'users', uid, 'transactions'))).size;
  });
}

/** Fails when the page is wider than the window, which shows as sideways scrolling. */
export async function assertNoSideScroll(page, where) {
  const [contentWidth, windowWidth] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    innerWidth,
  ]);
  if (contentWidth > windowWidth) {
    throw new Error(`${where}: content is ${contentWidth}px wide in a ${windowWidth}px window`);
  }
}

/** Writes transactions and settings documents straight into the emulator. */
export function seed(page, transactions, settings = {}) {
  return page.evaluate(
    async ([transactions, settings]) => {
      const { doc, setDoc } = window.__fs;
      const uid = window.__auth.currentUser.uid;
      for (const transaction of transactions) {
        await setDoc(doc(window.__db, 'users', uid, 'transactions', transaction.id), {
          ...transaction,
          userId: uid,
        });
      }
      for (const [id, data] of Object.entries(settings)) {
        await setDoc(doc(window.__db, 'users', uid, 'settings', id), { ...data, userId: uid });
      }
    },
    [transactions, settings]
  );
}

/** Reads one document of the signed-in account from the server, or null. */
export function get(page, collectionName, id) {
  return page.evaluate(
    async ([collectionName, id]) => {
      const { doc, getDocFromServer } = window.__fs;
      const uid = window.__auth.currentUser.uid;
      const snapshot = await getDocFromServer(doc(window.__db, 'users', uid, collectionName, id));
      return snapshot.exists() ? snapshot.data() : null;
    },
    [collectionName, id]
  );
}

/** Deletes one document of the signed-in account. */
export function del(page, collectionName, id) {
  return page.evaluate(
    async ([collectionName, id]) => {
      const { doc, deleteDoc } = window.__fs;
      const uid = window.__auth.currentUser.uid;
      await deleteDoc(doc(window.__db, 'users', uid, collectionName, id));
    },
    [collectionName, id]
  );
}

/** Removes the signed-in account's transactions, receipts and core settings. */
export function wipe(page) {
  return page.evaluate(async () => {
    const { collection, getDocs, deleteDoc, doc } = window.__fs;
    const uid = window.__auth.currentUser.uid;
    const transactions = await getDocs(collection(window.__db, 'users', uid, 'transactions'));
    for (const transaction of transactions.docs) {
      await deleteDoc(doc(window.__db, 'users', uid, 'settings', `receipt_${transaction.id}`));
      await deleteDoc(transaction.ref);
    }
    for (const id of ['budget', 'chat', 'audit']) {
      await deleteDoc(doc(window.__db, 'users', uid, 'settings', id));
    }
  });
}

/** A plain expense, with any field overridable. */
export function tx(id, amount, date = '2026-11-02', overrides = {}) {
  return {
    id,
    type: 'expense',
    amount,
    category: 'Jajan',
    merchant: `Warung ${id}`,
    date,
    paymentMethod: 'Tunai',
    budgetClassification: 'wants',
    createdAt: '2026-11-02T01:00:00Z',
    ...overrides,
  };
}

/** Answers the app's own confirm box. `type` fills the word it asks for first. */
export async function answerDialog(page, { accept = true, type } = {}) {
  const dialog = page.getByRole('alertdialog');
  await dialog.waitFor();
  const message = await dialog.innerText();
  if (type) await dialog.getByRole('textbox').fill(type);
  await dialog
    .getByRole('button', { name: accept ? /^(Hapus|Hapus Semua|Mengerti)$/ : 'Batal' })
    .click();
  await dialog.waitFor({ state: 'detached' });
  return message;
}
