'use strict';

// ============================================================
//  TecXPaneL — Staging de sitios (efectos)
//
//  Copiar la carpeta pública de un sitio, publicar el staging en producción
//  y deshacer la publicación. Publicar prepara la carpeta nueva al lado
//  (public.next) y la cambia por la actual con un rename: la web nunca
//  queda a medias. La versión anterior se guarda en public.prev (fuera de
//  lo que sirve Nginx) para poder deshacer.
// ============================================================

const fs = require('fs');
const path = require('path');
const { runSafe } = require('../common/run');
const { PRESERVE_FILES, MERGE_DIRS } = require('./index');

const httpError = (status, msg) => Object.assign(new Error(msg), { http: status });

async function cp(args) {
  const r = await runSafe('cp', args, { timeout: 0 });
  if (!r.ok) throw httpError(500, 'No se pudieron copiar los ficheros: ' + ((r.stderr || '').split('\n')[0] || 'error'));
}

// Copia el contenido de src dentro de dst (dst puede existir ya, vacío o no).
async function copyTree(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  // "src/." copia el CONTENIDO (path.join quitaría el "." y copiaría la carpeta dentro).
  await cp(['-a', '--', `${src.replace(/\/+$/, '')}/.`, dst]);
}

const busy = new Set();
async function exclusive(key, fn) {
  if (busy.has(key)) throw httpError(409, 'Ya hay una publicación en curso para este sitio.');
  busy.add(key);
  try { return await fn(); } finally { busy.delete(key); }
}

// Publica los ficheros de stagingRoot en prodRoot conservando la configuración y
// las subidas de producción. → lista de lo conservado (para informar al usuario).
function publish(stagingRoot, prodRoot) {
  return exclusive(prodRoot, async () => {
    const base = path.dirname(prodRoot);
    const next = path.join(base, 'public.next');
    const prev = path.join(base, 'public.prev');
    fs.rmSync(next, { recursive: true, force: true });
    await copyTree(stagingRoot, next);
    const kept = [];
    for (const f of PRESERVE_FILES) {
      if (!fs.existsSync(path.join(prodRoot, f))) continue;
      await cp(['-a', '--', path.join(prodRoot, f), path.join(next, f)]);
      kept.push(f);
    }
    for (const d of MERGE_DIRS) {
      if (!fs.existsSync(path.join(prodRoot, d))) continue;
      await copyTree(path.join(prodRoot, d), path.join(next, d));
      kept.push(d + '/');
    }
    fs.rmSync(prev, { recursive: true, force: true });
    fs.renameSync(prodRoot, prev);
    try { fs.renameSync(next, prodRoot); } catch (e) { fs.renameSync(prev, prodRoot); throw e; }
    return kept;
  });
}

const hasPrevious = (prodRoot) => fs.existsSync(path.join(path.dirname(prodRoot), 'public.prev'));

// Deshace la última publicación intercambiando public y public.prev (repetirlo la rehace).
function undoPublish(prodRoot) {
  return exclusive(prodRoot, async () => {
    const base = path.dirname(prodRoot);
    const prev = path.join(base, 'public.prev');
    const tmp = path.join(base, 'public.swap');
    if (!fs.existsSync(prev)) throw httpError(404, 'No hay ninguna publicación que deshacer.');
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.renameSync(prodRoot, tmp);
    fs.renameSync(prev, prodRoot);
    fs.renameSync(tmp, prev);
  });
}

module.exports = { copyTree, publish, undoPublish, hasPrevious };
