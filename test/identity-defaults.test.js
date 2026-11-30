// SPDX-License-Identifier: GPL-3.0-or-later
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { hashPassword, verifyPassword } = require('../helpers/password');
const User = require('../models/user.model');

test('Mỗi tài khoản nhận khóa riêng ngay cả khi tạo cùng tiến trình', () => {
  const users = [new User(), new User()];
  assert.notEqual(users[0].apiKey, users[1].apiKey);
  assert.notEqual(users[0].tokenUser, users[1].tokenUser);
});
test('Mật khẩu mới có salt riêng, mật khẩu cũ vẫn xác thực được để nâng cấp', async () => {
  const value = 'du-lieu-thu-nghiem-abc';
  const first = await hashPassword(value);
  assert.notEqual(await hashPassword(value), first);
  assert.equal(await verifyPassword(value, first), true);
  assert.equal(await verifyPassword('invalid', first), false);
  assert.equal(await verifyPassword(value, createHash('md5').update(value).digest('hex')), true);
  assert.equal(await verifyPassword(value, null), false);
});
