const mongoose = require('mongoose');
const Admin = require('../models/Admin');
const logger = require('../utils/logger');

const DEFAULT_ADMIN_EMAIL = 'sunilkumar25@navgurukul.org';
const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_DEFAULT_PASSWORD || 'pass@sunil123';

const getAllowedAdminEmail = () =>
  String(process.env.ADMIN_ALLOWED_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();

const isAllowedAdminEmail = (email) =>
  Boolean(email) && String(email).trim().toLowerCase() === getAllowedAdminEmail();

let seedPromise = null;

/**
 * Ensure the single authorized Super Admin account exists in MongoDB.
 */
const ensurePrimaryAdmin = async () => {
  if (mongoose.connection.readyState !== 1) return null;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    const email = getAllowedAdminEmail();
    const existing = await Admin.findOne({ email });
    if (existing) {
      let changed = false;
      if (existing.role !== 'super_admin') {
        existing.role = 'super_admin';
        changed = true;
      }
      if (existing.status !== 'active') {
        existing.status = 'active';
        changed = true;
      }
      if (changed) {
        await existing.save();
      }
      return existing;
    }

    const baseUsername =
      email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '').slice(0, 30) || 'superadmin';
    let username = baseUsername;
    let suffix = 0;
    while (await Admin.findOne({ username }).select('_id').lean()) {
      suffix += 1;
      username = `${baseUsername.slice(0, 32)}_${suffix}`;
    }

    const admin = await Admin.create({
      username,
      email,
      passwordHash: DEFAULT_ADMIN_PASSWORD,
      role: 'super_admin',
      status: 'active',
      mfaEnabled: false,
      notes: 'Primary authorized Super Admin account'
    });
    logger.info(`[AdminSeed] Ensured primary administrator account for ${email}`);
    return admin;
  })().finally(() => {
    seedPromise = null;
  });

  return seedPromise;
};

module.exports = {
  DEFAULT_ADMIN_EMAIL,
  getAllowedAdminEmail,
  isAllowedAdminEmail,
  ensurePrimaryAdmin
};
