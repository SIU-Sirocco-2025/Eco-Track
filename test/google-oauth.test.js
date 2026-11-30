// SPDX-License-Identifier: GPL-3.0-or-later
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { join } = require('node:path');
const { test } = require('node:test');
const express = require('express');
const flash = require('express-flash');
const session = require('express-session');

test('Thiếu callback Google trên production sẽ ẩn nút và chặn cả hai đường dẫn OAuth', async (t) => {
  t.mock.method(console, 'warn', () => {});
  process.env.NODE_ENV = 'production';
  process.env.GOOGLE_CLIENT_ID = 'test-client';
  process.env.GOOGLE_CLIENT_SECRET = 'test-secret';
  delete process.env.GOOGLE_CALLBACK_URL;
  const { passport } = require('../config/passport');
  const app = express();
  app.set('views', join(__dirname, '../views'));
  app.set('view engine', 'pug');
  app.use(session({ secret: 'isolated-test-session', resave: false, saveUninitialized: false }));
  app.use(flash());
  app.use(passport.initialize());
  app.use(passport.session());
  app.use('/auth', require('../routers/client/user.route'));

  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  for (const page of ['login', 'register']) {
    const response = await fetch(origin + '/auth/' + page);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /<form\b/);
    assert.doesNotMatch(html, /href="\/auth\/google"/);
  }

  for (const route of ['google', 'google/callback']) {
    const response = await fetch(origin + '/auth/' + route, { redirect: 'manual' });
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), '/auth/login');
    const cookie = response.headers.get('set-cookie').split(';', 1)[0];
    const redirected = await fetch(origin + '/auth/login', { headers: { cookie } });
    assert.match(await redirected.text(), /Đăng nhập Google hiện chưa được bật\./);
  }
});
