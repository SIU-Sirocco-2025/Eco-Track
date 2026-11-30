// SPDX-License-Identifier: GPL-3.0-or-later
// Giữ bản gốc và sensor cùng bản chuẩn hóa; không suy ra trạm từ tên quận.
function cleanRecord(raw) {
  const p = raw.parameter || {};
  const period = raw.period || {};
  return {
    parameter: p.name || p.key || p.displayName || p.parameter || 'unknown',
    value: raw.value,
    unit: p.units,
    from: period.datetimeFrom?.local || period.datetimeFrom?.utc,
    to: period.datetimeTo?.local || period.datetimeTo?.utc,
  };
}

function aggregateByHour(records) {
  const buckets = new Map();
  for (const rec of records) {
    const c = rec.cleaned;
    const start = Date.parse(c.from), end = Date.parse(c.to);
    const collected = Date.parse(rec.collectedAt);
    if (end - start !== 3600000 || !Number.isFinite(collected) || end > collected ||
        !Number.isFinite(c.value) || !c.unit || c.parameter === 'unknown') continue;
    if (!buckets.has(start)) buckets.set(start, new Map());
    const sensors = buckets.get(start);
    const key = JSON.stringify([rec.provider, rec.mode, rec.sensorId, c.parameter]);
    const prior = sensors.get(key);
    if (!prior || collected >= Date.parse(prior.collectedAt)) sensors.set(key, rec);
  }
  return Array.from(buckets.values(), sensors => {
    const sources = [...sensors.values()];
    const { from, to } = sources[0].cleaned;
    const measurements = {};
    for (const { cleaned } of sources) {
      if (!Object.hasOwn(measurements, cleaned.parameter)) measurements[cleaned.parameter] = cleaned;
    }
    return {
      from: new Date(from), to: new Date(to), window: { fromLocal: from, toLocal: to }, measurements,
      raw: sources.map(rec => rec.raw),
      sourceRecords: sources.map(({sensorId, raw, collectedAt, sourceEndpoint, provider, mode}) => ({
        sensorId, raw, collectedAt, sourceEndpoint, provider: provider || 'openaq', mode: mode || 'observed',
      })),
    };
  });
}
module.exports = { cleanRecord, aggregateByHour };
