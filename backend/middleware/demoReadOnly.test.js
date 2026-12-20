import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDemoReadOnlyMiddleware } from './demoReadOnly.js';

function invoke(middleware, method) {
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

  middleware({ method }, res, () => { nextCalled = true; });
  return { nextCalled, statusCode, body };
}

test('demo mode rejects every API write method', () => {
  const middleware = createDemoReadOnlyMiddleware(true);

  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    const result = invoke(middleware, method);
    assert.equal(result.nextCalled, false);
    assert.equal(result.statusCode, 503);
    assert.equal(result.body.message, 'This demo API is read-only and does not accept submissions.');
  }
});

test('demo mode permits safe methods and normal mode preserves writes', () => {
  const demoMiddleware = createDemoReadOnlyMiddleware(true);
  for (const method of ['GET', 'HEAD', 'OPTIONS']) {
    assert.equal(invoke(demoMiddleware, method).nextCalled, true);
  }

  assert.equal(invoke(createDemoReadOnlyMiddleware(false), 'POST').nextCalled, true);
});
