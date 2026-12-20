import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDemoReadOnlyMiddleware } from './demoReadOnly.js';

function invoke(middleware, method, path = '/') {
  let nextCalled = false;
  let statusCode;
  let body;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      return this;
    },
  };

  middleware({ method, path }, res, () => { nextCalled = true; });
  return { nextCalled, statusCode, body };
}

test('demo mode rejects writes other than login and logout', () => {
  const middleware = createDemoReadOnlyMiddleware(true);

  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    const result = invoke(middleware, method, '/appointments');
    assert.equal(result.nextCalled, false);
    assert.equal(result.statusCode, 503);
    assert.equal(result.body.message, 'This demo API is read-only and does not accept submissions.');
  }

  for (const path of ['/auth/login', '/auth/logout']) {
    assert.equal(invoke(middleware, 'POST', path).nextCalled, true);
  }
  assert.equal(invoke(middleware, 'PUT', '/auth/login').statusCode, 503);
});

test('demo mode permits safe methods and normal mode preserves writes', () => {
  const demoMiddleware = createDemoReadOnlyMiddleware(true);
  for (const method of ['GET', 'HEAD', 'OPTIONS']) {
    assert.equal(invoke(demoMiddleware, method).nextCalled, true);
  }

  assert.equal(invoke(createDemoReadOnlyMiddleware(false), 'POST').nextCalled, true);
});
