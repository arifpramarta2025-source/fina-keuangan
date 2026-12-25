// Security rules: what each kind of account may read and write.
// Every line is one attempt against the emulator: allowed() must succeed, denied() must fail.
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  getCountFromServer,
  query,
  where,
  orderBy,
  limit,
} from 'firebase/firestore';
import fs from 'fs';
import { step } from '../helpers.mjs';

const OWNER_EMAIL = 'pemilik@example.com';
const PARTNER_EMAIL = 'pasangan@example.com';

const rules = await initializeTestEnvironment({
  projectId: 'demo-rules2',
  firestore: {
    host: '127.0.0.1',
    port: 8080,
    rules: fs.readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8'),
  },
});

/** The database as seen by an account with this uid and sign-in token. */
const signedIn = (uid, token) => rules.authenticatedContext(uid, token).firestore();

// The ledger owner and the second member. Andi's uid is "andi", Sari's is "nov".
const andi = signedIn('andi', { email: OWNER_EMAIL, email_verified: true });
const sari = signedIn('nov', { email: PARTNER_EMAIL, email_verified: true });
// Accounts that must be kept out.
const sariUnverified = signedIn('nov', { email: PARTNER_EMAIL, email_verified: false });
const stranger = signedIn('x', { email: 'x@y.z', email_verified: true });
const wrongEmailWithOwnerUid = signedIn('andi', { email: 'x@y.z', email_verified: true });
const anonymous = rules.unauthenticatedContext().firestore();
const outsiders = [sariUnverified, stranger, wrongEmailWithOwnerUid, anonymous];

let attempts = 0;
const allowed = async (attempt) => {
  attempts += 1;
  await assertSucceeds(attempt);
};
const denied = async (attempt) => {
  attempts += 1;
  await assertFails(attempt);
};

/** A transaction of the shared ledger, which lives under the owner's uid. */
const transaction = (database, id) => doc(database, `users/andi/transactions/${id}`);
const setting = (database, id) => doc(database, `users/andi/settings/${id}`);
const logEntry = (database, id) => doc(database, `users/andi/activity/${id}`);
const ledgerPointer = (database) => doc(database, 'ledger/main');

step('Only Andi creates the ledger pointer, once, pointing at himself');
await denied(setDoc(ledgerPointer(sari), { ownerUid: 'nov' }));
await denied(setDoc(ledgerPointer(andi), { ownerUid: 'lain' }));
await allowed(setDoc(ledgerPointer(andi), { ownerUid: 'andi' }));
await allowed(getDoc(ledgerPointer(sari)));
await denied(setDoc(ledgerPointer(andi), { ownerUid: 'andi2' }));
await denied(setDoc(ledgerPointer(sari), { ownerUid: 'nov' }));
await denied(deleteDoc(ledgerPointer(andi)));

step('Both members read and write transactions and shared settings');
await allowed(setDoc(transaction(sari, 't1'), { userId: 'andi', amount: 1, date: '2026-11-05' }));
await denied(setDoc(transaction(sari, 't2'), { userId: 'nov' }));
await allowed(getDoc(transaction(andi, 't1')));
await allowed(updateDoc(transaction(andi, 't1'), { amount: 2, userId: 'andi' }));
await allowed(updateDoc(transaction(sari, 't1'), { amount: 3, userId: 'andi' }));
await allowed(getDocs(collection(sari, 'users/andi/transactions')));
await allowed(
  getCountFromServer(
    query(collection(sari, 'users/andi/transactions'), where('date', '<', '2026-09-01'))
  )
);
await allowed(setDoc(setting(sari, 'budget'), { x: 1 }));
await allowed(getDoc(setting(andi, 'budget')));
await allowed(setDoc(setting(sari, 'receipt_t1'), { image: 'x' }));

step("Each member's chat is closed to the other");
await allowed(setDoc(setting(andi, 'chat'), { m: [] }));
await denied(getDoc(setting(sari, 'chat')));
await denied(setDoc(setting(sari, 'chat'), { m: [] }));
await denied(deleteDoc(setting(sari, 'chat')));
await allowed(setDoc(setting(sari, 'chat_nov'), { m: [] }));
await allowed(getDoc(setting(sari, 'chat_nov')));
await denied(getDoc(setting(andi, 'chat_nov')));
await denied(setDoc(setting(andi, 'chat_nov'), { m: [] }));
// Listing every setting would expose the other member's chat.
await denied(getDocs(collection(andi, 'users/andi/settings')));

step('The activity log is written under your own name and never changed');
await allowed(
  setDoc(logEntry(sari, 'l1'), { actorUid: 'nov', actorName: 'Sari', at: 'x', summary: 's' })
);
await denied(setDoc(logEntry(sari, 'l2'), { actorUid: 'andi', actorName: 'Andi' }));
await denied(updateDoc(logEntry(sari, 'l1'), { summary: 'palsu' }));
await denied(deleteDoc(logEntry(sari, 'l1')));
await denied(updateDoc(logEntry(andi, 'l1'), { summary: 'palsu' }));
await denied(deleteDoc(logEntry(andi, 'l1')));
await allowed(
  getDocs(query(collection(andi, 'users/andi/activity'), orderBy('at', 'desc'), limit(30)))
);
await denied(setDoc(logEntry(sari, 'l3'), { actorUid: 'nov', at: 5 }));

step('A setting must have a shape the app can use');
await allowed(
  setDoc(setting(sari, 'budget'), { monthlyIncomeTarget: 10000000, needsPercentage: 50 })
);
await denied(setDoc(setting(sari, 'budget'), { monthlyIncomeTarget: 'sepuluh juta' }));
await denied(setDoc(setting(sari, 'budget'), { emergencyFundTarget: -1 }));
await denied(setDoc(setting(sari, 'budget'), { needsPercentage: 120 }));
await denied(setDoc(setting(sari, 'budget'), { savingsPercentage: '20' }));
await allowed(setDoc(setting(sari, 'categories'), { expense: [], income: [{ name: 'Gaji' }] }));
await denied(setDoc(setting(sari, 'categories'), { expense: 'Jajan' }));
await allowed(setDoc(setting(andi, 'chat'), { messages: [{ id: '1', content: 'halo' }] }));
await denied(setDoc(setting(andi, 'chat'), { messages: 'halo' }));
await denied(setDoc(setting(sari, 'chat_nov'), { messages: { 0: 'halo' } }));
await denied(
  setDoc(setting(andi, 'chat'), { messages: Array.from({ length: 201 }, (_, index) => index) })
);
await allowed(setDoc(setting(sari, 'audit'), { result: { healthScore: 70 } }));
await denied(setDoc(setting(sari, 'audit'), { result: 'bagus' }));
await denied(setDoc(setting(sari, 'receipt_t1'), { image: 5 }));
await denied(setDoc(setting(sari, 'receipt_t2'), { userId: 'andi' }));
await allowed(setDoc(setting(sari, 'receipt_t2'), { image: 'data:image/jpeg;base64,AA' }));
// A refused save leaves the stored document as it was, and deleting stays possible.
await allowed(deleteDoc(setting(sari, 'receipt_t2')));
await allowed(updateDoc(setting(sari, 'budget'), { wantsPercentage: 30 }));
await denied(updateDoc(setting(sari, 'budget'), { wantsPercentage: 300 }));

step('Unverified, unknown and signed-out accounts get nothing');
for (const outsider of outsiders) {
  await denied(getDoc(transaction(outsider, 't1')));
  await denied(setDoc(transaction(outsider, 't1'), { userId: 'andi' }));
  await denied(getDoc(setting(outsider, 'budget')));
  await denied(getDocs(collection(outsider, 'users/andi/activity')));
  await denied(getDoc(ledgerPointer(outsider)));
}

step('A transaction must carry figures a sum can use');
const valid = { userId: 'andi', type: 'expense', amount: 25000, date: '2026-11-05' };
await allowed(
  setDoc(transaction(sari, 'v1'), { ...valid, budgetClassification: 'wants', merchant: 'Kopi' })
);
await denied(setDoc(transaction(sari, 'v2'), { ...valid, amount: '25000' }));
await denied(setDoc(transaction(sari, 'v3'), { ...valid, amount: -1 }));
await denied(setDoc(transaction(sari, 'v4'), { ...valid, date: '05/11/2026' }));
await denied(setDoc(transaction(sari, 'v5'), { userId: 'andi', type: 'expense', amount: 1 }));
await denied(setDoc(transaction(sari, 'v6'), { ...valid, type: 'transfer' }));
await denied(setDoc(transaction(sari, 'v7'), { ...valid, budgetClassification: 'luxury' }));
await denied(setDoc(transaction(sari, 'v8'), { ...valid, merchant: 7 }));
await denied(updateDoc(transaction(sari, 'v1'), { amount: 'banyak', userId: 'andi' }));
await denied(updateDoc(transaction(sari, 'v1'), { date: 'kemarin', userId: 'andi' }));
await allowed(updateDoc(transaction(sari, 'v1'), { amount: 30000, userId: 'andi' }));

step('A record from an older version can be edited as long as its figures are left alone');
await rules.withSecurityRulesDisabled((admin) =>
  setDoc(doc(admin.firestore(), 'users/andi/transactions/lama'), {
    userId: 'andi',
    amount: '1000', // text, as an older version saved it
    date: '2025-01-05',
    subCategory: 'Kopi',
  })
);
await allowed(
  updateDoc(transaction(sari, 'lama'), { subCategory: 'Minuman Ringan', userId: 'andi' })
);
await denied(updateDoc(transaction(sari, 'lama'), { category: 'Jajan', userId: 'andi' }));
await allowed(
  updateDoc(transaction(sari, 'lama'), { amount: 1000, category: 'Jajan', userId: 'andi' })
);

step('Members delete transactions; nothing outside the ledger is reachable');
await allowed(deleteDoc(transaction(sari, 't1')));
await denied(getDoc(doc(stranger, 'other/x')));
await denied(setDoc(doc(sari, 'other/x'), { a: 1 }));

console.log(`rules ok: ${attempts} attempts checked`);
await rules.cleanup();
