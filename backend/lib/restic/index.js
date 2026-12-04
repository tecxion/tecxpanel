'use strict';

// ============================================================
//  TecXPaneL — Copias incrementales con restic: helpers puros
//
//  El repositorio vive en el mismo destino remoto de las copias (S3/SFTP), en
//  la subcarpeta `restic/`, y restic llega a él con su backend `rclone:` (las
//  credenciales siguen viajando por env vars RCLONE_CONFIG_TXPL_*). Cada copia
//  guarda una carpeta fija con las mismas piezas que un backup normal, pero sin
//  comprimir, para que restic reaproveche lo que no cambió entre copias.
// ============================================================

const path = require('path');
const { BACKUP_DIR } = require('../backups/manifest');

// Ruta FIJA: restic busca la copia anterior por host + rutas, y con la misma ruta
// solo vuelve a leer lo que cambió.
const STAGE_DIR = path.join(BACKUP_DIR, 'restic-stage');
const HOST = 'txpl'; // fijo: si cambias de VPS, el nuevo ve las mismas copias
const TAG = 'txpl';

// Copias que se conservan (las demás se borran tras cada copia).
const KEEP = { daily: 7, weekly: 4, monthly: 12 };

// rclone:<remoto>/restic (el remoto puede ser `txpl:ruta`, `txpl:` o `txplcrypt:`).
function repoFor(remote) {
  const base = remote.endsWith(':') ? remote : `${remote.replace(/\/+$/, '')}/`;
  return `rclone:${base}restic`;
}

const isValidRepoPassword = (p) => typeof p === 'string' && p.length >= 12 && p.length <= 256;
const isSnapshotId = (s) => typeof s === 'string' && /^[0-9a-f]{8,64}$/.test(s);

const backupArgs = () => ['backup', '--host', HOST, '--tag', TAG, STAGE_DIR];
const forgetArgs = () => ['forget', '--host', HOST, '--tag', TAG,
  '--keep-daily', String(KEEP.daily), '--keep-weekly', String(KEEP.weekly), '--keep-monthly', String(KEEP.monthly), '--prune'];
const snapshotsArgs = () => ['snapshots', '--json', '--host', HOST, '--tag', TAG];

// Salida de `restic snapshots --json` → lista (la más reciente primero).
function parseSnapshots(text) {
  let arr;
  try { arr = JSON.parse(String(text || '')); } catch (_) { return []; }
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((s) => s && isSnapshotId(s.id) && typeof s.time === 'string')
    .map((s) => ({
      id: s.id,
      short: s.short_id || s.id.slice(0, 8),
      time: s.time,
      // restic ≥ 0.17 incluye el resumen; antes no hay tamaño.
      size: s.summary?.total_bytes_processed ?? null,
      added: s.summary?.data_added ?? null,
    }))
    .sort((a, b) => (a.time < b.time ? 1 : -1));
}

// ¿El error de restic dice que la contraseña no abre el repositorio?
const isWrongPassword = (stderr) => /wrong password|no key found/i.test(String(stderr || ''));

module.exports = {
  STAGE_DIR, HOST, TAG, KEEP, repoFor, isValidRepoPassword, isSnapshotId,
  backupArgs, forgetArgs, snapshotsArgs, parseSnapshots, isWrongPassword,
};
