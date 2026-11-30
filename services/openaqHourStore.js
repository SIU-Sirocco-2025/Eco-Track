// SPDX-License-Identifier: GPL-3.0-or-later
const { isDeepStrictEqual } = require('node:util');
const { cleanRecord, aggregateByHour } = require('./openaqRecords');

function mergeHour(previous, incoming) {
  if (!previous) return incoming;
  const stored = previous.sourceRecords || [];
  const combined = [...stored];
  for (const record of incoming.sourceRecords) {
    const identical = stored.some(old => old.sensorId === record.sensorId &&
      old.provider === record.provider && old.mode === record.mode &&
      isDeepStrictEqual(old.raw, record.raw));
    if (!identical) combined.push(record);
  }
  const [hour] = aggregateByHour(combined.map(record => ({ ...record, cleaned: cleanRecord(record.raw) })));
  // Bản cũ có số đo nhưng thiếu định danh sensor. Giữ nguyên nguồn chưa xác định.
  const legacyRaw = (previous.raw || []).filter(raw =>
    !stored.some(record => isDeepStrictEqual(record.raw, raw)) &&
    !hour.raw.some(observed => isDeepStrictEqual(observed, raw)));
  hour.raw = [...legacyRaw, ...hour.raw];
  hour.measurements = { ...previous.measurements, ...hour.measurements };
  return hour;
}

async function storeHour(model, incoming, reviewEnabled) {
  // Khóa duy nhất theo đầu giờ và so sánh phiên bản ngăn hai collector ghi đè nhau.
  for (let attempt = 0; attempt < 8; attempt++) {
    const previous = await model.findOne({ from: incoming.from }).select('+sourceRecords +raw').lean();
    const merged = mergeHour(previous, incoming);
    if (previous && isDeepStrictEqual(previous.sourceRecords, merged.sourceRecords)) return;
    const values = { ...merged, ...(reviewEnabled ? { sourceReviewPending: true } : {}) };
    if (previous) {
      const result = await model.updateOne({ _id: previous._id,
        sourceRecords: previous.sourceRecords ?? { $exists: false } }, { $set: values });
      if (result.matchedCount) return;
    } else {
      try { await model.create(values); return; }
      catch (error) { if (error.code !== 11000) throw error; }
    }
  }
  throw new Error('Xung đột ghi số đo OpenAQ sau 8 lần thử.');
}
module.exports = { mergeHour, storeHour };
