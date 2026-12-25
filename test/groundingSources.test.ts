import test from 'node:test';
import assert from 'node:assert/strict';
import { groundingSources } from '../src/utils/groundingSources';

test('https pages are listed with their title', () => {
  const sources = groundingSources({
    groundingChunks: [{ web: { uri: 'https://bi.go.id/kurs', title: 'Kurs BI' } }],
  });
  assert.deepEqual(sources, [{ title: 'Kurs BI', uri: 'https://bi.go.id/kurs' }]);
});

test('a page without a title gets a plain label', () => {
  const sources = groundingSources({ groundingChunks: [{ web: { uri: 'https://ojk.go.id' } }] });
  assert.equal(sources[0].title, 'Sumber Web');
});

test('links that are not https are left out', () => {
  const sources = groundingSources({
    groundingChunks: [
      { web: { uri: 'http://example.com' } },
      { web: { uri: 'javascript:alert(1)' } },
      { web: {} },
      {},
      null,
    ],
  });
  assert.deepEqual(sources, []);
});

test('an answer without search has no sources', () => {
  assert.deepEqual(groundingSources(null), []);
  assert.deepEqual(groundingSources(undefined), []);
  assert.deepEqual(groundingSources({ groundingChunks: 'none' }), []);
});
