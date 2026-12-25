// Finn replies arriving in pieces, the fallback route, quota errors and a dropped stream.
// The fake AI in e2e/fakeAi.mjs picks its behaviour from a keyword in the question.
import { chromium, openPage, get, wipe, step, finish, OUT, PHONE } from '../helpers.mjs';
import assert from 'assert';

const FULL_REPLY = 'Bulan ini pengeluaran Anda aman dan terkendali.';

/** Just enough speech recognition for the microphone button to appear. */
const FAKE_SPEECH = `(() => {
  class FakeRecognition {
    start() {}
    stop() {}
    abort() {}
  }
  window.SpeechRecognition = FakeRecognition;
  window.webkitSpeechRecognition = FakeRecognition;
})()`;

const browser = await chromium.launch();
const { page, errors } = await openPage(browser, { viewport: PHONE, initScript: FAKE_SPEECH });

// Which chat route each question went to: the streamed one, or the one that answers whole.
const routesCalled = [];
page.on('request', (request) => {
  if (request.url().includes('/api/ai/chat')) {
    routesCalled.push(request.url().endsWith('/stream') ? 'stream' : 'whole');
  }
});
/** Checks the routes used since the last check, then starts counting afresh. */
const assertRoutes = (expected, message) => {
  assert.deepEqual(routesCalled, expected, message);
  routesCalled.length = 0;
};

await page.locator('nav button:visible', { hasText: 'Dashboard' }).first().waitFor();
await wipe(page);

step('The microphone in Catat AI turns into a stop button while listening');
await page.locator('div.fixed.bottom-20 button:visible').last().click();
await page.waitForTimeout(250);
await page
  .locator('div.fixed.bottom-20 button:visible', { hasText: /Catat AI/ })
  .first()
  .click();
await page.getByLabel('Catat dengan suara').click();
await page.getByLabel('Berhenti mendengarkan').waitFor();

step('On a phone the send button is not covered by the bottom bar');
await page.reload();
await page.locator('nav button:visible', { hasText: 'Finn AI' }).first().click();
const questionBox = page.getByPlaceholder(/Tanyakan soal keuangan/);
await questionBox.waitFor();
const isSendButtonOnTop = await page.evaluate(() => {
  const button = document.querySelector('button[title="Kirim pesan"]');
  const box = button.getBoundingClientRect();
  const topElement = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
  return button.contains(topElement);
});
assert.ok(isSendButtonOnTop, 'tombol kirim tertutup');

const ask = async (question) => {
  await questionBox.fill(question);
  await questionBox.press('Enter');
};
const savedMessages = async () => (await get(page, 'settings', 'chat')).messages;

step('A streamed reply shows while it arrives and is saved once');
await ask('apa kabar keuangan');
const liveReply = page.locator('[aria-live=polite]');
await liveReply.waitFor({ timeout: 4000 });
await page.getByText('Bulan ini pengeluaran').waitFor();
const partial = await liveReply.innerText();
assert.ok(!partial.includes('terkendali.'), 'harus masih sebagian: ' + partial);
await page.screenshot({ path: `${OUT}/stream-partial.png` });
assert.equal(await questionBox.isDisabled(), true);
await page.getByText(FULL_REPLY).first().waitFor();
await liveReply.waitFor({ state: 'detached' });
await page.waitForTimeout(500);
let messages = await savedMessages();
assert.equal(messages.length, 2);
assert.equal(messages[1].content, FULL_REPLY);
assertRoutes(['stream']);

step('Search sources are listed under the reply');
await ask('cek sumber');
await page.getByText('Rujukan Google Search').waitFor({ timeout: 6000 });
await page.waitForTimeout(300);
routesCalled.length = 0;

step('When streaming does not start, the ordinary route answers instead');
await ask('html');
await page.getByText('Jawaban utuh dari rute biasa').waitFor();
assertRoutes(['stream', 'whole']);

step('A quota error is shown and not retried');
await ask('kuota');
await page.getByText(/Kuota AI harian habis/).waitFor();
assertRoutes(['stream']);

step('A stream that fails before any text shows an error, without a second attempt');
await ask('gagalawal');
await page.getByText('Koneksi ke Finn terputus').waitFor();
assertRoutes(['stream']);

step('A stream dropped midway keeps the text received and says it was cut');
await ask('putus');
await page.getByText('Jawaban terputus').waitFor({ timeout: 8000 });
assertRoutes(['stream'], 'tidak boleh dobel');
await page.waitForTimeout(400);
messages = await savedMessages();
assert.match(messages.at(-1).content, /^Bulan ini pengeluaran Anda [\s\S]*terputus/);

await wipe(page);
await finish(browser, errors);
