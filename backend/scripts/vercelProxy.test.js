import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { createProxyHandler } = require('../../api/[...path].js');

function responseRecorder() {
  return {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    end(body) { this.body = body; },
  };
}

test('proxies same-origin API requests and preserves cookies in both directions', async () => {
  const prior = process.env.API_PROXY_URL;
  process.env.API_PROXY_URL = 'https://hospital-api.example.invalid';
  let upstream;
  const proxy = createProxyHandler(async (url, options) => {
    upstream = { url: String(url), options };
    return new Response('{"admin":{"id":"safe"}}', {
      status: 200,
      headers: { 'content-type': 'application/json', 'set-cookie': 'vh_token=opaque; HttpOnly; Secure; SameSite=Strict; Path=/' },
    });
  });
  const res = responseRecorder();

  try {
    await proxy({
      method: 'GET',
      url: '/api/auth/profile',
      headers: { cookie: 'vh_token=opaque', origin: 'https://vunnam-hospital-piduguralla.vercel.app' },
    }, res);
  } finally {
    if (prior === undefined) delete process.env.API_PROXY_URL;
    else process.env.API_PROXY_URL = prior;
  }

  assert.equal(upstream.url, 'https://hospital-api.example.invalid/api/auth/profile');
  assert.equal(upstream.options.headers.get('cookie'), 'vh_token=opaque');
  assert.equal(res.statusCode, 200);
  assert.match(res.headers['set-cookie'].join('; '), /HttpOnly; Secure; SameSite=Strict/);
  assert.equal(res.body.toString(), '{"admin":{"id":"safe"}}');
});

test('fails closed when the backend origin is missing or unsafe', async () => {
  const prior = process.env.API_PROXY_URL;
  const proxy = createProxyHandler(async () => {
    throw new Error('Upstream should not be called.');
  });
  const res = responseRecorder();
  try {
    delete process.env.API_PROXY_URL;
    await proxy({ method: 'GET', url: '/api/health', headers: {} }, res);
  } finally {
    if (prior !== undefined) process.env.API_PROXY_URL = prior;
  }

  assert.equal(res.statusCode, 503);
  assert.equal(res.headers['content-type'], 'application/json; charset=utf-8');
});
