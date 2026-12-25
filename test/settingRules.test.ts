import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseBackup } from '../src/utils/backup.ts';
import { MAX_STORED_CHAT_MESSAGES, withValidSetting } from '../src/utils/settingRules.ts';

const setting = (id: string, data: Record<string, unknown>) => withValidSetting({ id, data }).data;

test('budget figures the rules would refuse are repaired or left out', () => {
  assert.deepEqual(
    setting('budget', {
      monthlyIncomeTarget: '10000000',
      emergencyFundTarget: -5,
      currentEmergencyFund: 12_000_000,
      needsPercentage: '50',
      wantsPercentage: 130,
      savingsPercentage: 'dua puluh',
      userId: 'pemilik',
    }),
    {
      monthlyIncomeTarget: 10_000_000,
      currentEmergencyFund: 12_000_000,
      needsPercentage: 50,
      userId: 'pemilik',
    }
  );
  assert.deepEqual(setting('budget', { savingsPercentage: 0 }), { savingsPercentage: 0 });
});

test('settings that cannot be repaired are refused', () => {
  assert.throws(() => setting('categories', { expense: 'Jajan' }), /pengaturan categories/);
  assert.throws(() => setting('chat', { messages: 'halo' }), /pengaturan chat/);
  assert.throws(() => setting('chat_abc', { messages: {} }), /pengaturan chat_abc/);
  assert.throws(() => setting('audit', { result: [] }), /pengaturan audit/);
  assert.throws(() => setting('receipt_t1', { userId: 'x' }), /pengaturan receipt_t1/);
});

test('usable settings pass unchanged, and an overlong chat keeps its newest messages', () => {
  const categories = { expense: [{ name: 'Jajan' }], income: [] };
  assert.deepEqual(setting('categories', categories), categories);
  assert.deepEqual(setting('receipt_t1', { image: 'data:x' }), { image: 'data:x' });
  assert.deepEqual(setting('lainnya', { apa: 'saja' }), { apa: 'saja' });

  const messages = Array.from({ length: MAX_STORED_CHAT_MESSAGES + 5 }, (_, index) => index);
  const kept = setting('chat', { messages }).messages as number[];
  assert.equal(kept.length, MAX_STORED_CHAT_MESSAGES);
  assert.equal(kept.at(-1), messages.at(-1));
});

test('a backup with a damaged setting is rejected before anything is written', () => {
  const file = (settings: unknown[]) =>
    JSON.stringify({ format: 'fina-backup', version: 1, transactions: [], settings });
  assert.throws(
    () => parseBackup(file([{ id: 'receipt_a', data: { image: 7 } }])),
    /pengaturan receipt_a tidak valid/
  );
  const repaired = parseBackup(file([{ id: 'budget', data: { needsPercentage: '40' } }]));
  assert.deepEqual(repaired.settings[0].data, { needsPercentage: 40 });
});
