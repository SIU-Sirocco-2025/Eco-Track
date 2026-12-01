// SPDX-License-Identifier: GPL-3.0-or-later
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

test('Bản đồ AQI dùng nguồn tile nguồn mở không cần API key và chuẩn hóa giờ Việt Nam', () => {
  const script = fs.readFileSync(path.join(root, 'public/client/js/script.js'), 'utf8');
  assert.doesNotMatch(script, /basemaps\.cartocdn\.com/);
  assert.match(script, /tile\.openstreetmap\.org/);
  assert.match(script, /timeZone:\s*'Asia\/Ho_Chi_Minh'/);
});

test('Biểu đồ dự báo kiểm tra tồn tại phần tử DOM và dùng giờ Asia/Ho_Chi_Minh', () => {
  const forecast = fs.readFileSync(path.join(root, 'public/client/js/forecast.js'), 'utf8');
  assert.match(forecast, /if\s*\(!districtSelect\s*\|\|\s*!btnForecast/);
  assert.match(forecast, /timeZone:\s*'Asia\/Ho_Chi_Minh'/);
  const momentMixin = fs.readFileSync(path.join(root, 'views/client/mixins/moment.pug'), 'utf8');
  assert.match(momentMixin, /utcOffset\(420\)/);
});

test('Trang API Docs dùng tên miền thật, đúng chính tả và đồng nhất giấy phép CC BY 4.0', () => {
  const docsPug = fs.readFileSync(path.join(root, 'views/client/pages/docs/index.pug'), 'utf8');
  assert.match(docsPug, /https:\/\/ecotrack\.salgo\.io\.vn/);
  assert.doesNotMatch(docsPug, /Production \(ecotrack\.asia\)/);
  assert.doesNotMatch(docsPug, /Chễ số/);
  assert.doesNotMatch(docsPug, /ODC‑BY 1\.0/);
  assert.ok(fs.existsSync(path.join(root, 'public/robots.txt')));
});
