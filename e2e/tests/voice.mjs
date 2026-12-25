// Voice input in Catat AI, with a simulated SpeechRecognition.
import {
  chromium,
  openPage,
  wipe,
  countTransactions,
  step,
  finish,
  OUT,
  PHONE,
} from '../helpers.mjs';
import assert from 'assert';

/**
 * Stands in for the browser's speech recognition. The test speaks through window.__say(),
 * and reads back what the app did through window.__started and window.__aborted.
 * Setting window.__startError makes the microphone fail the way a denied permission does.
 */
const FAKE_SPEECH = `(() => {
  class FakeRecognition {
    constructor() {
      window.__rec = this;
    }
    start() {
      window.__started = (window.__started || 0) + 1;
      if (window.__startError) {
        setTimeout(() => {
          this.onerror({ error: window.__startError });
          this.onend();
        }, 10);
      }
    }
    stop() {
      this.onend && this.onend();
    }
    abort() {
      window.__aborted = true;
      this.onerror && this.onerror({ error: 'aborted' });
      this.onend && this.onend();
    }
  }
  window.webkitSpeechRecognition = FakeRecognition;
  window.SpeechRecognition = FakeRecognition;
  window.__say = (parts) => {
    window.__rec.onresult({ results: parts.map((text) => [{ transcript: text }]) });
  };
})()`;

/** A browser without speech recognition at all. */
const NO_SPEECH = `
  Object.defineProperty(window, 'webkitSpeechRecognition', { value: undefined });
  Object.defineProperty(window, 'SpeechRecognition', { value: undefined });
`;

const browser = await chromium.launch();
const { page, errors } = await openPage(browser, { viewport: PHONE, initScript: FAKE_SPEECH });

const waitForApp = (target = page) =>
  target.locator('nav button:visible', { hasText: 'Dashboard' }).first().waitFor();
const openCatatAi = async (target = page) => {
  await target.locator('div.fixed.bottom-20 button:visible').last().click();
  await target.waitForTimeout(250);
  await target
    .locator('div.fixed.bottom-20 button:visible', { hasText: /Catat AI/ })
    .first()
    .click();
};
const say = (sentence) => page.evaluate((sentence) => window.__say([sentence]), sentence);
const microphone = page.getByLabel('Catat dengan suara');

await waitForApp();
await wipe(page);

step('Speech fills the text box as it arrives, then becomes a draft, never a saved record');
await openCatatAi();
await microphone.click();
await page.getByText('Mendengarkan').waitFor();
await page.screenshot({ path: `${OUT}/voice-listening.png` });
await say('beli kopi dua puluh');
assert.equal(await page.locator('textarea').inputValue(), 'beli kopi dua puluh');
await say('beli kopi dua puluh lima ribu pakai qris');
assert.equal(
  await page.locator('textarea').inputValue(),
  'beli kopi dua puluh lima ribu pakai qris'
);
await page.getByLabel('Berhenti mendengarkan').click();
await page.locator('#tx-amount').waitFor({ timeout: 12000 });
assert.equal(await page.locator('#tx-amount').inputValue(), '25.000');
await page.screenshot({ path: `${OUT}/voice-draft.png` });
assert.equal(await countTransactions(page), 0, 'tidak simpan otomatis');

step('Closing the pop up while listening cancels instead of parsing');
await page.reload();
await waitForApp();
await openCatatAi();
await microphone.click();
await say('beli sesuatu 5000');
await page.locator('.fixed.inset-0 button').first().click();
await page.waitForTimeout(300);
assert.equal(await page.evaluate(() => window.__aborted), true);

step('A denied microphone permission is explained');
await page.reload();
await waitForApp();
await openCatatAi();
await page.evaluate(() => {
  window.__startError = 'not-allowed';
});
await microphone.click();
await page.getByText('Izin mikrofon ditolak').waitFor();
assert.equal(await page.getByText('Mendengarkan').count(), 0);

step('A browser without speech recognition shows no microphone button');
const silent = await openPage(browser, { viewport: PHONE, initScript: NO_SPEECH });
await waitForApp(silent.page);
await openCatatAi(silent.page);
await silent.page.locator('textarea').waitFor();
assert.equal(await silent.page.getByLabel('Catat dengan suara').count(), 0);

await wipe(page);
await finish(browser, errors);
