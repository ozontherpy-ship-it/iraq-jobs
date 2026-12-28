'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { createServer } = require('../server');

const PNG = `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]).toString('base64')}`;
const BASE = { prompt: 'a cat', image: null, aspect_ratio: '9:16', duration: 10 };
const KEY = 'test-key-secret';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function stubFal(responses) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    const next = responses.shift();
    if (!next) throw new Error('unexpected call');
    if (next instanceof Error) throw next;
    return next;
  };
  return { fetch, calls };
}

async function start(t, options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vs-'));
  const publicDir = path.join(dir, 'public');
  fs.mkdirSync(publicDir);
  fs.writeFileSync(path.join(publicDir, 'index.html'), '<h1>hi</h1>');
  fs.writeFileSync(path.join(publicDir, '.env'), 'secret');
  fs.writeFileSync(path.join(dir, 'secret.txt'), 'secret');
  fs.symlinkSync(path.join(dir, 'secret.txt'), path.join(publicDir, 'link.txt'));
  const server = createServer({ publicDir, env: {}, ...options });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.close();
    server.closeAllConnections();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const { port } = server.address();

  // http.request so that tests can set Host and send raw paths.
  return (url, { method = 'GET', headers = {}, body } = {}) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: url, method, headers }, (res) => {
      let text = '';
      res.on('data', (c) => { text += c; });
      res.on('end', () => resolve({
        status: res.statusCode,
        text,
        headers: res.headers,
        json: () => JSON.parse(text),
      }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

const post = (request, body, headers = {}) => request('/api/generate', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: typeof body === 'string' ? body : JSON.stringify(body),
});

test('demo mode', async (t) => {
  const request = await start(t);
  assert.deepEqual((await request('/api/config')).json(), { mode: 'demo' });
  const res = await post(request, BASE);
  assert.equal(res.status, 501);
  assert.ok(res.json().error);
});

test('static files and path traversal', async (t) => {
  const request = await start(t);
  const index = await request('/');
  assert.equal(index.status, 200);
  assert.match(index.headers['content-type'], /text\/html/);
  for (const url of ['/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/.env', '/link.txt', '/%00', '/%zz', '/missing']) {
    const res = await request(url);
    assert.equal(res.status, 404, url);
    assert.ok(res.json().error);
  }
});

test('rejects foreign Host, cross-origin Origin and wrong Content-Type', async (t) => {
  const stub = stubFal([]);
  const request = await start(t, { env: { FAL_KEY: KEY }, fetch: stub.fetch });
  assert.equal((await request('/api/config', { headers: { Host: 'evil.example' } })).status, 403);
  assert.equal((await post(request, BASE, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await post(request, BASE, { Origin: 'null' })).status, 403);
  assert.equal((await post(request, BASE, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal(stub.calls.length, 0);
});

test('validates input without calling fal', async (t) => {
  const stub = stubFal([]);
  const request = await start(t, { env: { FAL_KEY: KEY }, fetch: stub.fetch });
  const big = `data:image/png;base64,${'A'.repeat(Math.ceil((10 * 1024 * 1024 + 3) / 3) * 4)}`;
  const cases = [
    ['not json', 400],
    ['[]', 400],
    [{ ...BASE, prompt: '  ' }, 400],
    [{ ...BASE, prompt: 5 }, 400],
    [{ ...BASE, prompt: 'x'.repeat(2501) }, 400],
    [{ ...BASE, aspect_ratio: '4:3' }, 400],
    [{ ...BASE, duration: '5' }, 400],
    [{ ...BASE, image: 'https://example.com/a.png' }, 400],
    [{ ...BASE, image: 'data:image/gif;base64,R0lGODlh' }, 400],
    [{ ...BASE, image: PNG.replace('png', 'jpeg') }, 400],
    [{ ...BASE, image: big }, 413],
    ['x'.repeat(15 * 1024 * 1024), 413],
  ];
  for (const [body, status] of cases) {
    const res = await post(request, body);
    assert.equal(res.status, status, String(JSON.stringify(body)).slice(0, 80));
    assert.ok(res.json().error);
  }
  assert.equal(stub.calls.length, 0);
});

test('text-to-video: submit, poll, result', async (t) => {
  const stub = stubFal([
    json({ request_id: 'req-1' }),
    json({ status: 'IN_QUEUE' }),
    json({ status: 'IN_PROGRESS' }),
    json({ status: 'COMPLETED' }),
    json({ video: { url: 'https://cdn.example/v.mp4' } }),
  ]);
  const request = await start(t, { env: { FAL_KEY: KEY }, fetch: stub.fetch });
  assert.deepEqual((await request('/api/config')).json(), { mode: 'fal' });
  const created = await post(request, BASE);
  assert.equal(created.status, 202);
  const url = `/api/jobs/${created.json().id}`;
  assert.deepEqual((await request(url)).json(), { status: 'queued' });
  assert.deepEqual((await request(url)).json(), { status: 'running' });
  const done = { status: 'done', videoUrl: 'https://cdn.example/v.mp4' };
  assert.deepEqual((await request(url)).json(), done);
  assert.deepEqual((await request(url)).json(), done); // cached

  const [submit, status, , , result] = stub.calls;
  assert.equal(submit.url, 'https://queue.fal.run/fal-ai/kling-video/v3/standard/text-to-video');
  assert.equal(submit.init.headers.Authorization, `Key ${KEY}`);
  assert.deepEqual(JSON.parse(submit.init.body), { duration: '10', prompt: 'a cat', aspect_ratio: '9:16' });
  assert.equal(status.url, 'https://queue.fal.run/fal-ai/kling-video/requests/req-1/status');
  assert.equal(result.url, 'https://queue.fal.run/fal-ai/kling-video/requests/req-1');
  assert.equal(stub.calls.length, 5);
});

test('image-to-video with overridden model', async (t) => {
  const stub = stubFal([json({ request_id: 'r' })]);
  const env = { FAL_KEY: KEY, FAL_IMAGE_MODEL: 'acme/model/i2v', FAL_IMAGE_FIELD: 'image_url' };
  const request = await start(t, { env, fetch: stub.fetch });
  assert.equal((await post(request, { ...BASE, prompt: '', image: PNG })).status, 202);
  assert.equal(stub.calls[0].url, 'https://queue.fal.run/acme/model/i2v');
  const payload = JSON.parse(stub.calls[0].init.body);
  assert.equal(payload.image_url, PNG);
  assert.ok(payload.prompt);
  assert.ok(!('aspect_ratio' in payload));
});

test('upstream errors never leak the key', async (t) => {
  t.mock.method(console, 'error', () => {});
  const stub = stubFal([
    json({ detail: `bad ${KEY}` }, 422),
    json({ request_id: 'r' }),
    new Error(`network ${KEY}`),
    json({ status: 'COMPLETED' }),
    json({ detail: [{ msg: 'content rejected' }] }, 422),
  ]);
  const request = await start(t, { env: { FAL_KEY: KEY }, fetch: stub.fetch });
  const failed = await post(request, BASE);
  assert.equal(failed.status, 502);
  assert.ok(!failed.text.includes(KEY));
  const url = `/api/jobs/${(await post(request, BASE)).json().id}`;
  assert.deepEqual((await request(url)).json(), { status: 'queued' }); // temporary failure
  const final = (await request(url)).json();
  assert.equal(final.status, 'error');
  assert.match(final.error, /content rejected/);
  assert.ok(!JSON.stringify(console.error.mock.calls.map((c) => c.arguments)).includes(KEY));
});

test('rate limit, unknown job and unknown route', async (t) => {
  const stub = stubFal([json({ request_id: 'r' })]);
  const request = await start(t, { env: { FAL_KEY: KEY, MAX_GENERATIONS_PER_MINUTE: '1' }, fetch: stub.fetch });
  assert.equal((await post(request, BASE)).status, 202);
  assert.equal((await post(request, BASE)).status, 429);
  assert.equal((await request('/api/jobs/nope')).status, 404);
  assert.equal((await request('/api/nope')).status, 404);
});

test('refuses to send the key over plain HTTP to a remote host', () => {
  assert.throws(() => createServer({ env: { FAL_QUEUE_URL: 'http://example.com' } }));
});
