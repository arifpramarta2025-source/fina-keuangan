import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pdfPreviewSource } from '../src/utils/pdfPreview.ts';

test('a PDF preview is always opened as a PDF, whatever type the file claimed', () => {
  assert.equal(
    pdfPreviewSource('data:application/pdf;base64,JVBERi0='),
    'data:application/pdf;base64,JVBERi0='
  );
  // A web page renamed to .pdf must not be shown as a page.
  assert.equal(
    pdfPreviewSource('data:text/html;base64,PHNjcmlwdD4='),
    'data:application/pdf;base64,PHNjcmlwdD4='
  );
  assert.equal(pdfPreviewSource('data:;base64,AAAA'), 'data:application/pdf;base64,AAAA');
});
