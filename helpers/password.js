// SPDX-License-Identifier: GPL-3.0-or-later
const { randomBytes, scrypt, timingSafeEqual, createHash } = require('node:crypto');
const derive = require('node:util').promisify(scrypt);
async function hashPassword(value) {
  const salt = randomBytes(16).toString('hex');
  const key = await derive(value, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
  return 'scrypt-v1$' + salt + '$' + key.toString('hex');
}
async function verifyPassword(value, stored) {
  if (typeof value !== 'string' || typeof stored !== 'string') return false;
  if (/^[a-f0-9]{32}$/.test(stored)) {
    return timingSafeEqual(createHash('md5').update(value).digest(), Buffer.from(stored, 'hex'));
  }
  const parts = /^scrypt-v1\$([a-f0-9]{32})\$([a-f0-9]{128})$/.exec(stored);
  if (!parts) return false;
  const key = await derive(value, parts[1], 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
  return timingSafeEqual(key, Buffer.from(parts[2], 'hex'));
}
async function upgradePassword(model, user, value) {
  if (!/^[a-f0-9]{32}$/.test(user.password)) return true;
  const result = await model.updateOne({ _id: user._id, password: user.password },
    { $set: { password: await hashPassword(value) } });
  if (result.matchedCount) return true;
  const current = await model.findById(user._id).select('password').lean();
  return verifyPassword(value, current?.password);
}
module.exports = { hashPassword, verifyPassword, upgradePassword };
