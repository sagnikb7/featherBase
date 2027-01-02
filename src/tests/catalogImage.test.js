import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import serverless from 'serverless-http';
import app from '#src/app.js';
import { CONSTANTS } from '#constants/common.js';
import birdModel from '#models/birdBasicModel.js';
import { isCatalogImage } from '#utils/catalogImage.js';

const handle = serverless(app);
const catalogImage = `${CONSTANTS.cdn.IMAGES_BASE}/fixture.jpg`;
const aviCommonsImage = `${CONSTANTS.avicommons.IMAGES_BASE}/fuwduc-339539195-480.jpg`;
const aviCommonsAlphaImage = `${CONSTANTS.avicommons.IMAGES_BASE}/tunswa-AKom1aC695IZABRL-480.jpg`;

function request(path, query = '') {
  return handle({
    version: '2.0',
    rawPath: path,
    rawQueryString: query,
    headers: {},
    requestContext: { http: { method: 'GET', sourceIp: '127.0.0.1' } },
  }, {});
}

function requestImage(url) {
  return request('/v1.0/birds/image-proxy', new URLSearchParams({ url }).toString());
}

describe('catalog image proxy', () => {
  it('only contacts the configured HTTPS image directory', async (t) => {
    const upstream = t.mock.method(globalThis, 'fetch', async () => new Response());
    for (const url of [
      'https://example.test/fixture.jpg',
      catalogImage.replace('https:', 'http:'),
      `${CONSTANTS.cdn.HOST_URL}/fixture.jpg`,
    ]) {
      assert.equal((await requestImage(url)).statusCode, 403);
    }
    assert.equal(upstream.mock.callCount(), 0);
  });

  it('serves an approved image with redirects disabled and an upstream deadline', async (t) => {
    const upstream = t.mock.method(globalThis, 'fetch', async () => new Response(Uint8Array.of(255, 216, 255), {
      headers: { 'Content-Type': 'image/jpeg' },
    }));
    const response = await requestImage(catalogImage);
    const [url, options] = upstream.mock.calls[0].arguments;

    assert.equal(response.statusCode, 200);
    assert.equal(response.headers['content-type'], 'image/jpeg');
    assert.equal(url.href, catalogImage);
    assert.equal(options.redirect, 'error');
    assert.ok(options.signal instanceof AbortSignal);
  });

  it('allows valid HTTPS AviCommons image URLs and rejects invalid sizes or paths', async (t) => {
    const upstream = t.mock.method(globalThis, 'fetch', async () => new Response(Uint8Array.of(255, 216, 255), {
      headers: { 'Content-Type': 'image/jpeg' },
    }));
    const okResponse = await requestImage(aviCommonsImage);
    assert.equal(okResponse.statusCode, 200);
    assert.equal(upstream.mock.calls[0].arguments[0].href, aviCommonsImage);

    const alphaResponse = await requestImage(aviCommonsAlphaImage);
    assert.equal(alphaResponse.statusCode, 200);
    assert.equal(upstream.mock.calls[1].arguments[0].href, aviCommonsAlphaImage);

    for (const url of [
      aviCommonsImage.replace('https:', 'http:'),
      `${CONSTANTS.avicommons.IMAGES_BASE}/fuwduc-339539195-1200.jpg`,
      `${CONSTANTS.avicommons.IMAGES_BASE}/sub/fuwduc-339539195-480.jpg`,
      `${aviCommonsImage}?foo=bar`,
    ]) {
      assert.equal((await requestImage(url)).statusCode, 403);
    }
    assert.equal(upstream.mock.callCount(), 2);

    const lean = JSON.parse(readFileSync(new URL('../../web/src/data/avicommons-lean.json', import.meta.url), 'utf8'));
    for (const [serial, [code, key]] of Object.entries(lean)) {
      const candidate = new URL(`${CONSTANTS.avicommons.IMAGES_BASE}/${code}-${key}-480.jpg`);
      assert.equal(isCatalogImage(candidate), true, `serial #${serial} rejected: ${candidate.href}`);
    }
  });

  it('rejects unsupported content types and oversized images before forwarding them', async (t) => {
    const upstream = t.mock.method(globalThis, 'fetch', async () => new Response('fixture', {
      headers: { 'Content-Type': 'text/plain' },
    }));
    assert.equal((await requestImage(catalogImage)).statusCode, 502);
    upstream.mock.mockImplementation(async () => new Response('fixture', {
      headers: { 'Content-Type': 'image/jpeg', 'Content-Length': '8388609' },
    }));
    assert.equal((await requestImage(catalogImage)).statusCode, 502);
  });

  it('also enforces the byte limit when the upstream omits Content-Length', async (t) => {
    const chunk = new Uint8Array(4 * 1024 * 1024);
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(chunk);
        controller.enqueue(chunk);
        controller.enqueue(Uint8Array.of(0));
        controller.close();
      },
    });
    t.mock.method(globalThis, 'fetch', async () => new Response(stream, {
      headers: { 'Content-Type': 'image/jpeg' },
    }));

    assert.equal((await requestImage(catalogImage)).statusCode, 502);
  });
});

it('keeps internal API failure details out of public responses', async (t) => {
  t.mock.method(birdModel, 'get', async () => { throw new Error('internal fixture details'); });
  const response = await request('/v1.0/birds/1');

  assert.equal(response.statusCode, 500);
  assert.deepEqual(JSON.parse(response.body), { status: false, error: { message: 'Internal server error' } });
});
