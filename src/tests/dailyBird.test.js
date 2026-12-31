import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import serverless from 'serverless-http';
import app from '#src/app.js';
import config from '#config';
import birdModel from '#models/birdBasicModel.js';
import metaModel from '#models/metaModel.js';
import { isLocalPipelineRequest } from '#middlewares/localPipelineDoc.js';
import { getDailyBird } from '#services/birdService.js';

const birds = [
  { serialNumber: 3, name: 'Barn Owl' },
  { serialNumber: 12, name: 'Indian Roller' },
  { serialNumber: 24, name: 'Osprey' },
  { serialNumber: 39, name: 'Black Kite' },
];

function useCatalog(t, entries = birds) {
  const serials = entries.map(({ serialNumber }) => serialNumber);
  const distinct = t.mock.method(birdModel, 'distinct', async () => [...serials].reverse());
  const get = t.mock.method(birdModel, 'get', async ({ serialNumber }) =>
    entries.filter((bird) => bird.serialNumber === serialNumber));
  t.mock.method(metaModel, 'get', async () => [{ images: [{ file: 'fixture.jpg', tags: ['adult'] }] }]);
  return { distinct, get };
}

// Use the same Express adapter as Netlify. The test needs neither a listening socket nor MongoDB.
const handle = serverless(app);
async function rawRequest(
  path,
  { query = '', method = 'GET', headers = {}, body, sourceIp = '127.0.0.1' } = {},
) {
  const response = await handle({
    version: '2.0',
    rawPath: path,
    rawQueryString: query,
    headers,
    body,
    requestContext: { http: { method, sourceIp } },
  }, {});
  return { status: response.statusCode, headers: response.headers, text: response.body };
}

async function request(path, options = {}) {
  const response = await rawRequest(path, options);
  return { status: response.status, headers: response.headers, body: JSON.parse(response.text) };
}

describe('daily bird selection', () => {
  it('uses actual serials and gives the same pick for the same date regardless of query order', async (t) => {
    const { distinct } = useCatalog(t);
    const first = await getDailyBird('2026-12-30');
    distinct.mock.mockImplementation(async () => birds.map(({ serialNumber }) => serialNumber));
    const second = await getDailyBird('2026-12-30');

    assert.ok(birds.some(({ serialNumber }) => serialNumber === first?.serialNumber));
    assert.deepEqual(second, first);
  });

  it('varies the pick across dates without walking the catalog in serial order', async (t) => {
    useCatalog(t);
    const dates = Array.from({ length: 8 }, (_, index) => `2026-12-${21 + index}`);
    const featured = await Promise.all(dates.map(getDailyBird));
    const indices = featured.map((bird) => birds.findIndex(({ serialNumber }) => serialNumber === bird?.serialNumber));

    assert.ok(indices.every((index) => index >= 0), 'all selections must be in the sparse catalog');
    assert.ok(new Set(indices).size > 1, 'the selected species should change');
    assert.ok(indices.slice(1).some((index, previous) => index !== (indices[previous] + 1) % birds.length));
  });
});

describe('birds HTTP routes', () => {
  it('returns compact, paginated results for a numeric catalog search', async (t) => {
    useCatalog(t);
    t.mock.method(birdModel, 'count', async () => 1);
    const result = await request('/v1.0/birds', { query: 'search=24&size=1' });

    assert.equal(result.status, 200);
    assert.deepEqual(result.body, {
      success: true,
      data: [{ id: 24, serialNumber: 24, name: 'Osprey' }],
      pagination: { page: 1, size: 1, total: 1, totalPages: 1, hasNext: false, hasPrevious: false },
    });
  });

  it('serves the UTC date and full detail with images from the literal daily route', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-30T23:55:00Z') });
    useCatalog(t);
    const daily = await request('/v1.0/birds/daily');

    assert.equal(daily.status, 200);
    assert.equal(daily.headers['cache-control'], 'no-cache');
    assert.equal(daily.body.day, '2026-12-30');
    assert.equal(daily.body.success, true);
    assert.match(daily.body.data.meta.images[0].cdn, /^https:\/\/.+\/fixture\.jpg$/);

    const detail = await request(`/v1.0/birds/${daily.body.data.serialNumber}`);
    assert.equal(detail.status, 200);
    assert.deepEqual(daily.body.data, detail.body.data);
  });

  it('returns an explicit empty result when the catalog has no eligible birds', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-30T01:00:00Z') });
    const { get } = useCatalog(t, []);
    const result = await request('/v1.0/birds/daily');

    assert.equal(result.status, 404);
    assert.deepEqual(result.body, { success: false, day: '2026-12-30', data: null });
    assert.equal(get.mock.callCount(), 0);
  });

  it('announces the closest existing serials and both catalog boundaries', async (t) => {
    const { get } = useCatalog(t);
    get.mock.mockImplementation(async ({ serialNumber }, sort, projection, { limit } = {}) => {
      if (typeof serialNumber === 'number') {
        return birds.filter((bird) => bird.serialNumber === serialNumber);
      }
      assert.deepEqual(projection, { _id: 0, serialNumber: 1 });
      assert.equal(limit, 1);
      const matching = birds.filter((bird) => sort.serialNumber === 1
        ? bird.serialNumber > serialNumber.$gt
        : bird.serialNumber >= serialNumber.$gte && bird.serialNumber < serialNumber.$lt);
      return sort.serialNumber === 1 ? matching.slice(0, 1) : matching.slice(-1);
    });

    for (const [serial, previous, next] of [[3, null, 12], [24, 12, 39], [39, 24, null]]) {
      const response = await request(`/v1.0/birds/${serial}`);
      assert.equal(response.status, 200);
      assert.deepEqual(response.body.neighbors, { previous, next });
    }
    assert.deepEqual((await request('/v1.0/birds/4')).body, { success: false, data: {} });
  });

  it('rejects invalid detail IDs and pagination before reading the catalog', async (t) => {
    const { get } = useCatalog(t);
    const detail = await request('/v1.0/birds/0');
    const list = await request('/v1.0/birds', { query: 'size=101' });

    assert.equal(detail.status, 400);
    assert.equal(list.status, 400);
    assert.equal(get.mock.callCount(), 0);
  });
});

describe('bird updates', () => {
  const token = 'fixture-token';
  const patch = {
    name: 'Osprey',
    serialNumber: 900,
    verification: { scientificName: { verified: true } },
  };

  function mockUpdate(t, configuredToken = token) {
    const readConfig = config.get.bind(config);
    t.mock.method(config, 'get', (key) => key === 'adminToken' ? configuredToken : readConfig(key));
    return t.mock.method(birdModel, 'update', async () => ({ serialNumber: 24, name: 'Osprey' }));
  }

  function sendUpdate(authorization) {
    const headers = { 'content-type': 'application/json' };
    if (authorization) headers.authorization = authorization;
    return request('/v1.0/birds/24', { method: 'PATCH', headers, body: JSON.stringify(patch) });
  }

  it('returns 503 when the admin token is unconfigured', async (t) => {
    const update = mockUpdate(t, '');

    assert.equal((await sendUpdate()).status, 503);
    assert.equal(update.mock.callCount(), 0);
  });

  it('rejects missing and incorrect tokens without writing', async (t) => {
    const update = mockUpdate(t);

    assert.equal((await sendUpdate()).status, 401);
    assert.equal((await sendUpdate('Bearer incorrect-token')).status, 401);
    assert.equal(update.mock.callCount(), 0);
  });

  it('updates only allowed fields and targets verification subfields individually', async (t) => {
    const update = mockUpdate(t);
    const result = await sendUpdate(`Bearer ${token}`);

    assert.equal(result.status, 200);
    assert.equal(result.body.data.serialNumber, 24);
    assert.equal(update.mock.callCount(), 1);
    assert.deepEqual(update.mock.calls[0].arguments, [
      { serialNumber: 24 },
      { $set: { name: 'Osprey', 'verification.scientificName': { verified: true } } },
    ]);
  });
});

describe('localhost-only /pipeline route', () => {
  it('serves pipeline-explainer.html on loopback localhost in non-production', async () => {
    const res = await rawRequest('/pipeline', {
      headers: { host: 'localhost:8888' },
      sourceIp: '127.0.0.1',
    });

    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /text\/html/);
    assert.equal(res.headers['cache-control'], 'no-store');
    assert.match(res.text, /featherBase — Data &amp; Image Pipeline Reference/);
  });

  it('rejects non-localhost hosts, external IPs, proxy headers, production, and Netlify with 404', async (t) => {
    const publicHost = await rawRequest('/pipeline', {
      headers: { host: 'featherbase.netlify.app' },
      sourceIp: '127.0.0.1',
    });
    assert.equal(publicHost.status, 404);

    const spoofedHost = await rawRequest('/pipeline', {
      headers: { host: 'localhost:8888' },
      sourceIp: '203.0.113.42',
    });
    assert.equal(spoofedHost.status, 404);

    const proxied = await rawRequest('/pipeline', {
      headers: { host: 'localhost:8888', 'x-forwarded-for': '203.0.113.42' },
      sourceIp: '127.0.0.1',
    });
    assert.equal(proxied.status, 404);

    const readConfig = config.get.bind(config);
    t.mock.method(config, 'get', (key) => (key === 'env' ? 'production' : readConfig(key)));
    const prodRes = await rawRequest('/pipeline', {
      headers: { host: 'localhost:8888' },
      sourceIp: '127.0.0.1',
    });
    assert.equal(prodRes.status, 404);

    assert.equal(
      isLocalPipelineRequest(
        { headers: { host: '[::1]:8888' }, socket: { remoteAddress: '::1' } },
        { env: 'development', isNetlify: false },
      ),
      true,
    );
    assert.equal(
      isLocalPipelineRequest(
        { headers: { host: 'localhost:8888' }, socket: { remoteAddress: '127.0.0.1' } },
        { env: 'development', isNetlify: true },
      ),
      false,
    );
  });
});
