import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import config from '#config';
import basicMiddleware from '#middlewares/basic.js';

async function getCspHeader(disableHttpsUpgrade) {
  const previous = config.get('disableHttpsUpgrade');
  config.set('disableHttpsUpgrade', disableHttpsUpgrade);

  try {
    const app = express();
    basicMiddleware(app);
    app.get('/ping', (_req, res) => res.json({ ok: true }));

    const server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    try {
      const { port } = server.address();
      const resp = await fetch(`http://127.0.0.1:${port}/ping`);
      return resp.headers.get('content-security-policy') || '';
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  } finally {
    config.set('disableHttpsUpgrade', previous);
  }
}

describe('basicMiddleware CSP upgrade-insecure-requests', () => {
  it('keeps upgrade-insecure-requests enabled by default', async () => {
    const csp = await getCspHeader(false);
    assert.match(csp, /upgrade-insecure-requests/);
  });

  it('omits upgrade-insecure-requests when disableHttpsUpgrade is true', async () => {
    const csp = await getCspHeader(true);
    assert.doesNotMatch(csp, /upgrade-insecure-requests/);
  });
});
