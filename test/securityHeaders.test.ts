import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import express from 'express';
import { securityHeaders } from '../server/securityHeaders.ts';

test('every response carries the protective headers, and none that blocks sign-in', async () => {
  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeaders);
  app.get('/', (_req, res) => res.send('ok'));
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));

  try {
    const { port } = server.address() as AddressInfo;
    const { headers } = await fetch(`http://127.0.0.1:${port}/`);
    const policy = headers.get('content-security-policy') ?? '';

    assert.match(policy, /frame-ancestors 'self'/);
    assert.match(policy, /object-src 'none'/);
    assert.equal(headers.get('x-content-type-options'), 'nosniff');
    assert.equal(headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.match(headers.get('strict-transport-security') ?? '', /max-age=\d+/);
    assert.match(headers.get('permissions-policy') ?? '', /microphone=\(self\)/);
    assert.equal(headers.get('x-powered-by'), null);

    // Google sign-in opens a pop-up and loads Google scripts. These would break it.
    assert.doesNotMatch(policy, /script-src|connect-src|default-src|frame-src/);
    assert.equal(headers.get('cross-origin-opener-policy'), null);
  } finally {
    server.close();
  }
});
