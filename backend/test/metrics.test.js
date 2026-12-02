'use strict';

// Historial de métricas: previsión de llenado del disco, reducción de series
// y conteo de líneas nuevas del access.log.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { forecastDiskFull, downsample, trendDetail, DAY, sustainedHigh, statusOf, tooManyErrors, appHealth } = require('../lib/metrics');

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

test('countLog: cuenta líneas y 5xx y deja la línea a medias para la siguiente muestra', async () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'txpl-metrics-'));
  process.env.TXPL_DIR = T; process.env.TXPL_DB = path.join(T, 't.db');
  const { countLog } = require('../lib/metrics/engine');
  const f = path.join(T, 'a.access.log');
  const l = (st) => `1.2.3.4 - - [02/Dec/2026:10:00:00 +0000] "GET / HTTP/1.1" ${st} 12 "-" "curl"\n`;
  fs.writeFileSync(f, l(200) + l(502) + l(404) + '1.2.3.4 - - [02/Dec/2026');
  const size = fs.statSync(f).size;
  const r = await countLog(f, 0, size);
  assert.deepEqual({ lines: r.lines, errors: r.errors }, { lines: 3, errors: 1 });
  assert.ok(r.end < size); // la línea incompleta no se consume
  fs.appendFileSync(f, ':10:00:01 +0000] "GET /x HTTP/1.1" 500 0 "-" "curl"\n');
  const r2 = await countLog(f, r.end, fs.statSync(f).size);
  assert.deepEqual({ lines: r2.lines, errors: r2.errors }, { lines: 1, errors: 1 });
});

test('avisos: CPU/RAM sostenidas, 5xx y salud de apps', () => {
  assert.equal(sustainedHigh([95, 92, 91, 99, 90, 93]), 93);
  assert.equal(sustainedHigh([95, 92, 91, 99, 20, 93]), null); // un bajón saca la media del umbral
  assert.equal(sustainedHigh([99, 99]), null); // pocas muestras: no hay datos para opinar
  assert.equal(statusOf('x "GET / HTTP/1.1" 503 0 "-" "y"'), 503);
  assert.equal(statusOf('basura'), 0);
  assert.ok(tooManyErrors({ total: 100, errors: 30 }));
  assert.ok(!tooManyErrors({ total: 1000, errors: 30 })); // 3 %: ruido
  assert.ok(!tooManyErrors({ total: 10, errors: 10 })); // pocas peticiones
  assert.equal(appHealth({ pm2Status: 'online', restarts: 2, prevRestarts: 2 }).status, 'ok');
  assert.equal(appHealth({ pm2Status: 'online', restarts: 9, prevRestarts: 5 }).status, 'down');
  assert.equal(appHealth({ pm2Status: 'errored', restarts: 5, prevRestarts: 5 }).status, 'down');
  assert.equal(appHealth({ pm2Status: 'online', restarts: 40, prevRestarts: undefined }).status, 'ok'); // primer tick
});
