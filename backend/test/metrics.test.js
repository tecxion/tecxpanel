'use strict';

// Historial de métricas: previsión de llenado del disco, reducción de series
// y conteo de líneas nuevas del access.log.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { forecastDiskFull, downsample, trendDetail, DAY } = require('../lib/metrics');

const GB = 1e9;
// 2 días de muestras cada hora creciendo `perDay` bytes al día desde `start`.
const series = (start, perDay) => Array.from({ length: 49 }, (_, i) => ({ ts: i * 3600, used: start + (perDay * i) / 24 }));

test('forecastDiskFull: disco que crece 2 GB/día con 10 GB libres → ~5 días', () => {
  const pts = series(86 * GB, 2 * GB); // acaba en 90 GB de 100
  const f = forecastDiskFull(pts, 100 * GB);
  assert.ok(Math.abs(f.perDay - 2 * GB) < 1e6);
  assert.ok(Math.abs(f.daysToFull - 5) < 0.01);
  assert.match(trendDetail(f), /\+2\.0 GB\/día.*5 días/);
});

test('forecastDiskFull: sin datos suficientes o disco que no crece → null', () => {
  assert.equal(forecastDiskFull(series(50 * GB, 0), 100 * GB), null);
  assert.equal(forecastDiskFull(series(50 * GB, -GB), 100 * GB), null);
  assert.equal(forecastDiskFull(series(50 * GB, GB).slice(0, 5), 100 * GB), null);
  // 12 muestras pero en menos de 12 h
  assert.equal(forecastDiskFull(Array.from({ length: 12 }, (_, i) => ({ ts: i * 60, used: i })), 100), null);
  assert.ok(DAY === 86400);
});

test('downsample: media para métricas, suma para peticiones, intacto si cabe', () => {
  const rows = [[1, 10, 0], [2, 20, 2], [3, 30, 4], [4, 40, 6]];
  assert.deepEqual(downsample(rows, 2), [[1, 15, 1], [3, 35, 5]]);
  assert.deepEqual(downsample(rows, 2, 'sum'), [[1, 30, 2], [3, 70, 10]]);
  assert.equal(downsample(rows, 10), rows);
});

test('countLines: cuenta solo las líneas entre dos posiciones del log', async () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'txpl-metrics-'));
  process.env.TXPL_DIR = T; process.env.TXPL_DB = path.join(T, 't.db');
  const { countLines } = require('../lib/metrics/engine');
  const f = path.join(T, 'a.log');
  fs.writeFileSync(f, 'uno\ndos\n');
  const mid = fs.statSync(f).size;
  fs.appendFileSync(f, 'tres\ncuatro\ncinco\n');
  assert.equal(await countLines(f, 0, mid), 2);
  assert.equal(await countLines(f, mid, fs.statSync(f).size), 3);
});
