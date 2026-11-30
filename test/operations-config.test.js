// SPDX-License-Identifier: GPL-3.0-or-later
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const nodemailer = require('nodemailer');
const {sendMail} = require('../helpers/sendMail');

test('Máy chủ production dừng trước kết nối nếu thiếu secret phiên', () => {
  const check = spawnSync(process.execPath, ['-e', "require('./config/env').validateEnv()"], {
    env: {...process.env, NODE_ENV:'production', MONGODB_URL:'mongodb://localhost/test', SESSION_SECRET:''},
    encoding:'utf8',
  });
  assert.notEqual(check.status, 0);
  assert.match(check.stderr, /SESSION_SECRET/);
});
test('Lời gọi gửi thư chỉ hoàn tất sau khi SMTP nhận hoặc trả lỗi', async t => {
  const error = new Error('SMTP test offline');
  t.mock.method(nodemailer, 'createTransport', () => ({
    sendMail: (_message, cb) => cb ? cb(error) : Promise.reject(error),
  }));
  await assert.rejects(sendMail('test@local.invalid', 'test', 'test'), /SMTP/);
});
