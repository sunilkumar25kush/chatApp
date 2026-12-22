const { test, describe, before, after, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const Admin = require('../models/Admin');
const oauth2Client = require('../config/google');
const { loginAdmin, googleLoginAdmin } = require('../controllers/adminAuthController');
const { adminProtect, signAdminToken } = require('../middleware/adminAuth');
const { ensurePrimaryAdmin } = require('../services/adminSeedService');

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

describe('Admin authentication restrictions & Google sign-in', () => {
  let mongoServer;
  const originalVerifyIdToken = oauth2Client.verifyIdToken;

  before(async () => {
    mongoServer = await MongoMemoryServer.create({
      binary: { version: '6.0.14' },
      instance: { launchTimeout: 30000 },
    });
    await mongoose.connect(mongoServer.getUri());
  });

  after(async () => {
    await mongoose.disconnect().catch(() => {});
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    await Admin.deleteMany({});
  });

  afterEach(() => {
    oauth2Client.verifyIdToken = originalVerifyIdToken;
  });

  test('ensurePrimaryAdmin creates sunilkumar25@navgurukul.org and loginAdmin authenticates pass@sunil123', async () => {
    const req = {
      headers: { 'user-agent': 'node-test' },
      ip: '127.0.0.1',
      body: { email: 'sunilkumar25@navgurukul.org', password: 'pass@sunil123' },
    };
    const res = createMockRes();

    await loginAdmin(req, res, (err) => {
      throw err;
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.token);
    assert.equal(res.body.admin.email, 'sunilkumar25@navgurukul.org');
    assert.equal(res.body.admin.role, 'super_admin');
  });

  test('loginAdmin rejects any non-authorized email with 403', async () => {
    await Admin.create({
      username: 'other_admin',
      email: 'other@example.com',
      passwordHash: 'SomeStrongPass123!',
      role: 'super_admin',
      status: 'active',
    });

    const req = {
      headers: {},
      ip: '127.0.0.1',
      body: { email: 'other@example.com', password: 'SomeStrongPass123!' },
    };
    const res = createMockRes();

    await loginAdmin(req, res, (err) => {
      throw err;
    });

    assert.equal(res.statusCode, 403);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /authorized administrator/i);
  });

  test('googleLoginAdmin rejects unauthorized Google accounts with 403', async () => {
    oauth2Client.verifyIdToken = async () => ({
      getPayload: () => ({
        email: 'intruder@gmail.com',
        email_verified: true,
        sub: 'google-sub-1',
      }),
    });

    const req = {
      headers: {},
      ip: '127.0.0.1',
      body: { idToken: 'fake-token' },
    };
    const res = createMockRes();

    await googleLoginAdmin(req, res, (err) => {
      throw err;
    });

    assert.equal(res.statusCode, 403);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /authorized administrator/i);
  });

  test('googleLoginAdmin signs in sunilkumar25@navgurukul.org when verified by Google', async () => {
    oauth2Client.verifyIdToken = async () => ({
      getPayload: () => ({
        email: 'sunilkumar25@navgurukul.org',
        email_verified: true,
        sub: 'google-sub-sunil',
      }),
    });

    const req = {
      headers: { 'user-agent': 'node-test' },
      ip: '127.0.0.1',
      body: { idToken: 'valid-google-token' },
    };
    const res = createMockRes();

    await googleLoginAdmin(req, res, (err) => {
      throw err;
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.token);
    assert.equal(res.body.admin.email, 'sunilkumar25@navgurukul.org');
  });

  test('adminProtect rejects missing token even outside production and blocks non-authorized admin emails', async () => {
    const primary = await ensurePrimaryAdmin();
    assert.equal(primary.email, 'sunilkumar25@navgurukul.org');

    const unauthReq = { headers: {} };
    const unauthRes = createMockRes();
    let nextCalled = false;
    await adminProtect(unauthReq, unauthRes, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(unauthRes.statusCode, 401);

    const rogue = await Admin.create({
      username: 'rogue_admin',
      email: 'rogue@example.com',
      passwordHash: 'SomeStrongPass123!',
      role: 'super_admin',
      status: 'active',
    });
    const rogueToken = signAdminToken(rogue);
    const rogueReq = { headers: { authorization: `Bearer ${rogueToken}` } };
    const rogueRes = createMockRes();
    await adminProtect(rogueReq, rogueRes, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(rogueRes.statusCode, 403);
  });
});
