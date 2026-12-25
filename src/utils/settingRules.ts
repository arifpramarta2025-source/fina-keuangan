/**
 * What firestore.rules accepts in a settings document (isValidSetting there), as code.
 * A backup or an import is passed through this before anything is written, so a write is
 * never refused halfway. Keep the two in step.
 */
import type { BackupDoc } from './backup';

const AMOUNT_FIELDS = ['monthlyIncomeTarget', 'emergencyFundTarget', 'currentEmergencyFund'];
const PERCENTAGE_FIELDS = ['needsPercentage', 'wantsPercentage', 'savingsPercentage'];
export const MAX_STORED_CHAT_MESSAGES = 200;

const isChatId = (id: string) => id === 'chat' || id.startsWith('chat_');

function toNumber(value: unknown): number | null {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) ? number : null;
}

/**
 * A budget figure the rules would refuse is turned into a number when it clearly is one
 * ("25"), and left out otherwise. The app then shows its default for that field.
 */
function repairBudget(data: BackupDoc['data']): BackupDoc['data'] {
  const repaired = { ...data };
  const repair = (field: string, max: number) => {
    if (!(field in repaired)) return;
    const number = toNumber(repaired[field]);
    if (number !== null && number >= 0 && number <= max) repaired[field] = number;
    else delete repaired[field];
  };
  AMOUNT_FIELDS.forEach((field) => repair(field, Infinity));
  PERCENTAGE_FIELDS.forEach((field) => repair(field, 100));
  return repaired;
}

const isAbsentOr = (data: BackupDoc['data'], field: string, test: (value: unknown) => boolean) =>
  !(field in data) || test(data[field]);

const isMap = (value: unknown) =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Returns the document in a shape the rules accept, or throws when it cannot be repaired. */
export function withValidSetting(item: BackupDoc): BackupDoc {
  const { id, data } = item;
  const refuse = () => new Error(`File cadangan rusak: pengaturan ${id} tidak valid.`);

  if (id === 'budget') {
    return { id, data: repairBudget(data) };
  }
  if (id === 'categories') {
    if (!isAbsentOr(data, 'expense', Array.isArray) || !isAbsentOr(data, 'income', Array.isArray)) {
      throw refuse();
    }
    return item;
  }
  if (isChatId(id)) {
    if (!isAbsentOr(data, 'messages', Array.isArray)) throw refuse();
    const messages = data.messages as unknown[] | undefined;
    return messages && messages.length > MAX_STORED_CHAT_MESSAGES
      ? { id, data: { ...data, messages: messages.slice(-MAX_STORED_CHAT_MESSAGES) } }
      : item;
  }
  if (id === 'audit') {
    if (!isAbsentOr(data, 'result', isMap)) throw refuse();
    return item;
  }
  if (id.startsWith('receipt_')) {
    if (typeof data.image !== 'string') throw refuse();
    return item;
  }
  return item;
}
