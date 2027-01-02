import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import config from '#config';
import basicMiddleware from '#middlewares/basic.js';

async function getHeaders(key, value) {
  const previous = config.get(key);
  config.set(key, value);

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
      return resp.headers;
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  } finally {
    config.set(key, previous);
  }
}

async function getCspHeader(disableHttpsUpgrade) {
  const headers = await getHeaders('disableHttpsUpgrade', disableHttpsUpgrade);
  return headers.get('content-security-policy') || '';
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

  it('allows HD Voice WASM, blob media/workers, and HuggingFace CDN redirects', async () => {
    const csp = await getCspHeader(true);
    assert.match(csp, /script-src[^;]*'wasm-unsafe-eval'/);
    assert.match(csp, /media-src[^;]*blob:/);
    assert.match(csp, /worker-src[^;]*blob:/);
    assert.match(csp, /connect-src[^;]*https:\/\/huggingface\.co/);
    assert.match(csp, /connect-src[^;]*https:\/\/\*\.huggingface\.co/);
    assert.match(csp, /connect-src[^;]*https:\/\/\*\.hf\.co/);
    assert.match(csp, /connect-src[^;]*https:\/\/cdn\.jsdelivr\.net/);
  });
});

describe('basicMiddleware cross-origin access', () => {
  it('stays same-origin only by default', async () => {
    const headers = await getHeaders('corsOrigin', '');
    assert.equal(headers.get('access-control-allow-origin'), null);
    assert.equal(headers.get('cross-origin-resource-policy'), 'same-origin');
  });

  it('allows the configured frontend origin', async () => {
    const headers = await getHeaders('corsOrigin', 'https://birds.example');
    assert.equal(headers.get('access-control-allow-origin'), 'https://birds.example');
    assert.equal(headers.get('cross-origin-resource-policy'), 'cross-origin');
  });
});
