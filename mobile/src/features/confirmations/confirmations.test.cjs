const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const ts = require('typescript');

const originalUrl = process.env.EXPO_PUBLIC_API_URL;
const previousLoader = require.extensions['.ts'];
require.extensions['.ts'] = (module, filename) => {
  const output = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  module._compile(output, filename);
};

const { ApiError, getCoverage, getOpenNow, getRecentConfirmations, sendConfirmation } =
  require('../../api/client.ts');

test.afterEach(() => {
  if (originalUrl === undefined) delete process.env.EXPO_PUBLIC_API_URL;
  else process.env.EXPO_PUBLIC_API_URL = originalUrl;
});

test.after(() => {
  if (previousLoader) require.extensions['.ts'] = previousLoader;
  else delete require.extensions['.ts'];
});

async function withServer(handler, run) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  process.env.EXPO_PUBLIC_API_URL = `http://127.0.0.1:${server.address().port}`;
  try {
    await run();
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

function respond(response, body, status = 200) {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
}

test('confirmation list and recent reports use the shared API endpoints', async () => {
  await withServer((request, response) => {
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname === '/open-now') {
      respond(response, [{ id: 1, name: 'Test', address: 'Casablanca', phone: null,
        last_status: 'open', last_confirmed_at: null, minutes_ago: 3 }]);
      return;
    }
    if (url.pathname === '/confirmations/recent') {
      assert.equal(url.searchParams.get('limit'), '8');
      respond(response, [{ id: 4, name: 'Test', status: 'closed', confirmed_at: '2026-12-03T19:00:00Z', minutes_ago: 2 }]);
      return;
    }
    response.writeHead(404).end();
  }, async () => {
    assert.equal((await getOpenNow())[0].minutes_ago, 3);
    assert.equal((await getRecentConfirmations(8))[0].status, 'closed');
  });
});

test('confirmation send accepts 202 and sends only the agreed fields', async () => {
  await withServer((request, response) => {
    assert.equal(request.method, 'POST');
    assert.equal(new URL(request.url, 'http://localhost').pathname, '/confirmations');
    let body = '';
    request.setEncoding('utf8');
    request.on('data', chunk => { body += chunk; });
    request.on('end', () => {
      assert.deepEqual(JSON.parse(body), { pharmacy_id: 7, status: 'closed' });
      respond(response, { event_id: 'demo-event', status: 'closed' }, 202);
    });
  }, async () => {
    assert.deepEqual(await sendConfirmation(7, 'closed'), { event_id: 'demo-event', status: 'closed' });
  });
});

test('coverage response validates GeoJSON coordinates before map rendering', async () => {
  const geometry = { type: 'Polygon', coordinates: [[[-7.6, 33.5], [-7.5, 33.5], [-7.5, 33.6], [-7.6, 33.5]]] };
  await withServer((_request, response) => {
    respond(response, {
      radius_m: 3000, open_count: 1, covered_pct: 60, uncovered_pct: 40,
      covered: geometry, uncovered: null,
      open_pharmacies: [{ id: 1, name: 'Test', lat: 33.55, lon: -7.55 }],
    });
  }, async () => {
    const coverage = await getCoverage();
    assert.equal(coverage.radius_m, 3000);
    assert.equal(coverage.covered?.type, 'Polygon');
  });

  await withServer((_request, response) => {
    respond(response, {
      radius_m: 3000, open_count: 1, covered_pct: 60, uncovered_pct: 40,
      covered: { type: 'Polygon', coordinates: [[[400, 33.5], [401, 33.5], [400, 33.5]]] },
      uncovered: null, open_pharmacies: [],
    });
  }, async () => {
    await assert.rejects(() => getCoverage(), (error) =>
      error instanceof ApiError && error.code === 'invalid_response');
  });
});
