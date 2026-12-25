import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeGeminiFailure } from '../server/geminiFailure.ts';

const withStatus = (status: number, message = 'x') => Object.assign(new Error(message), { status });

test('each kind of Gemini failure gets its own sentence', () => {
  const abort = Object.assign(new Error('This operation was aborted'), { name: 'AbortError' });
  assert.match(describeGeminiFailure(abort), /batas waktu/);
  assert.match(describeGeminiFailure(new SyntaxError('Unexpected end of JSON input')), /terpotong/);
  assert.match(describeGeminiFailure(withStatus(503, 'The model is overloaded')), /sibuk/);
  assert.match(describeGeminiFailure(withStatus(400, 'INVALID_ARGUMENT')), /menolak permintaan/);
  assert.match(describeGeminiFailure(withStatus(403, 'PERMISSION_DENIED')), /Kunci Gemini ditolak/);
  assert.match(describeGeminiFailure(withStatus(404, 'models/x is not found')), /tidak tersedia/);
  assert.match(describeGeminiFailure(new TypeError('fetch failed')), /tidak bisa menghubungi/);
});

test('an unknown failure still says something, and never repeats the raw error', () => {
  const secret = 'key=AIzaRAHASIA request to https://generativelanguage.googleapis.com';
  assert.match(describeGeminiFailure(withStatus(418, secret)), /kode 418/);
  assert.doesNotMatch(describeGeminiFailure(withStatus(418, secret)), /AIza|googleapis/);
  assert.match(describeGeminiFailure('aneh'), /tidak dikenali/);
  assert.match(describeGeminiFailure(null), /tidak dikenali/);
});
