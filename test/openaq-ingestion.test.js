// SPDX-License-Identifier: GPL-3.0-or-later
const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanRecord, aggregateByHour } = require('../services/openaqRecords');

function sample(from, to, value = 15) {
  const raw = { value, parameter: { name: 'pm25', units: 'µg/m³' },
    period: { datetimeFrom: { local: from }, datetimeTo: { local: to } } };
  return { raw, cleaned: cleanRecord(raw), provider: 'openaq', mode: 'observed',
    collectedAt: '2026-11-30T04:10:00Z', sensorId: 123 };
}
test('Một giờ UTC có một bản ghi cho mỗi cảm biến khi nguồn trả lại cùng số đo', () => {
  const a = sample('2026-11-30T02:00:00Z', '2026-11-30T03:00:00Z');
  const b = sample('2026-11-30T09:00:00+07:00', '2026-11-30T10:00:00+07:00');
  const hours = aggregateByHour([a, a, b, { ...a, sensorId: 124 }]);
  assert.equal(hours.length, 1);
  assert.deepEqual(hours[0].sourceRecords.map(r => r.sensorId), [123, 124]);
  assert.equal(hours[0].raw.length, 2);
});
test('Loại giờ chưa kết thúc tại thời điểm thu và số đo thiếu, giữ giờ đến muộn', () => {
  const late = sample('2026-11-29T01:00:00Z','2026-11-29T02:00:00Z');
  const hours = aggregateByHour([late, sample('2026-11-30T04:00:00Z','2026-11-30T05:00:00Z'),
    sample('2026-11-30T00:00:00Z','2026-11-30T01:00:00Z',null),
    sample('bad','bad')]);
  assert.equal(hours.length, 1);
  assert.equal(hours[0].to.toISOString(), '2026-11-29T02:00:00.000Z');
});

test('Một lần lấy bù giữ các sensor đã lưu, giờ thu gốc và dữ liệu cũ chưa có nguồn', () => {
  const { mergeHour } = require('../services/openaqHourStore');
  const first = sample('2026-11-30T02:00:00Z', '2026-11-30T03:00:00Z');
  const incoming = { ...first, sensorId: 456 };
  const [stored] = aggregateByHour([first]);
  const historical = { parameter: 'pm10', value: 22 };
  stored.raw.push(historical);
  stored.measurements.pm10 = historical;
  const [partial] = aggregateByHour([incoming]);
  const merged = mergeHour(stored, partial);
  assert.equal(merged.raw.length, 3);
  assert.deepEqual(merged.sourceRecords.map(r => r.sensorId), [123, 456]);
  assert.equal(merged.measurements.pm10.value, 22);
  const [repeat] = aggregateByHour([{ ...first, collectedAt: '2026-11-30T05:00:00Z' }]);
  assert.deepEqual(mergeHour(merged, repeat), merged);
});
