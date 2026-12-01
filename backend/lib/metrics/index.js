'use strict';

// ============================================================
//  TecXPaneL — Historial de métricas (helpers puros)
//
//  Previsión de llenado del disco por regresión lineal y reducción de
//  series largas a pocos puntos para dibujarlas. Sin estado ni E/S.
// ============================================================

const DAY = 86400;
const RANGES = { '1d': DAY, '7d': 7 * DAY, '30d': 30 * DAY };

// forecastDiskFull(points, total) → { daysToFull, perDay } | null
// points: [{ ts (s), used (bytes) }] de los últimos días. null si no hay datos
// suficientes (menos de 12 h o 12 muestras) o si el disco no crece.
function forecastDiskFull(points, total) {
  if (!total || points.length < 12) return null;
  const t0 = points[0].ts;
  if (points[points.length - 1].ts - t0 < DAY / 2) return null;
  const n = points.length;
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (const p of points) {
    const x = p.ts - t0;
    sx += x; sy += p.used; sxx += x * x; sxy += x * p.used;
  }
  const den = n * sxx - sx * sx;
  if (!den) return null;
  const slope = (n * sxy - sx * sy) / den; // bytes/s
  const perDay = slope * DAY;
  if (perDay <= 0) return null;
  const last = points[n - 1].used;
  return { daysToFull: Math.max(0, (total - last) / perDay), perDay };
}

// downsample(rows, max, agg) → como mucho `max` filas. rows: arrays [ts, v1, v2…].
// agg 'avg' (CPU/RAM/disco) o 'sum' (peticiones). Cada grupo toma el ts del primero.
function downsample(rows, max, agg = 'avg') {
  if (rows.length <= max) return rows;
  const size = Math.ceil(rows.length / max);
  const out = [];
  for (let i = 0; i < rows.length; i += size) {
    const g = rows.slice(i, i + size);
    const row = [g[0][0]];
    for (let k = 1; k < g[0].length; k++) {
      const s = g.reduce((a, r) => a + (r[k] || 0), 0);
      row.push(agg === 'sum' ? s : Math.round((s / g.length) * 10) / 10);
    }
    out.push(row);
  }
  return out;
}

// Texto de la alerta de tendencia (para el monitor de notificaciones).
function trendDetail(f) {
  const gb = (f.perDay / 1e9).toFixed(1);
  return `Al ritmo actual (+${gb} GB/día) el disco se llenará en unos ${Math.round(f.daysToFull)} días.`;
}

module.exports = { DAY, RANGES, forecastDiskFull, downsample, trendDetail };
