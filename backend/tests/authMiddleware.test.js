const { test } = require('node:test');
const assert = require('node:assert/strict');
const { protect } = require('../middleware/authMiddleware');

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

test('protect rejects requests with no token with 401 even when NODE_ENV is development', async () => {
  const originalEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'development';

  try {
    const req = { headers: {} };
    const res = createMockRes();
    let nextCalled = false;

    await protect(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
    assert.equal(req.user, undefined);
    assert.match(res.body.message, /no token provided/i);
  } finally {
    process.env.NODE_ENV = originalEnv;
  }
});
