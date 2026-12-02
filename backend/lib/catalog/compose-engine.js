'use strict';

// ============================================================
//  TecXPaneL — Catálogo: motor del modo 'compose' (multicontenedor)
//
//  Prepara /opt/txpl/data/catalog/<app>/ con el compose (plantilla o
//  ficheros oficiales fijados a una versión) y un .env 0600 con los
//  secretos, comprueba que ningún puerto queda expuesto fuera de
//  127.0.0.1 y lo levanta con `docker compose -p txpl-app-<app>`.
// ============================================================

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { runSafe } = require('../common/run');
const { queries } = require('../../database');
const { bindLocalPorts, exposedPorts, mergeEnv, parseEnv, RECIPES } = require('./compose');
const { containerName } = require('./index');

const TXPL_DIR = process.env.TXPL_DIR || '/opt/txpl';
const appDir = (id) => path.join(TXPL_DIR, 'data', 'catalog', id);
const LONG = { timeout: 0, maxBuffer: 64 * 1024 * 1024 };
const lastLines = (r, n = 15) => String((r.stdout || '') + (r.stderr || '')).split('\n').filter(Boolean).slice(-n).join('\n');

const compose = (id, args) => runSafe('docker', ['compose', '-p', containerName(id), ...args], { cwd: appDir(id), ...LONG });

async function fetchSources(recipe, dir, write) {
  if (recipe.git) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'txpl-compose-'));
    try {
      write(`⏳ Descargando ${recipe.git.repo} (${recipe.git.ref})...\n`);
      const c = await runSafe('git', ['clone', '--depth', '1', '--branch', recipe.git.ref, '--filter=blob:none', '--sparse', '--', recipe.git.repo, tmp], LONG);
      if (!c.ok) throw new Error('git clone falló: ' + lastLines(c, 3));
      const s = await runSafe('git', ['-C', tmp, 'sparse-checkout', 'set', recipe.git.path], LONG);
      if (!s.ok) throw new Error('git sparse-checkout falló: ' + lastLines(s, 3));
      fs.cpSync(path.join(tmp, recipe.git.path), dir, { recursive: true });
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
  for (const [rel, url] of Object.entries(recipe.download || {})) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    const r = await runSafe('curl', ['-fsSL', '--max-time', '120', '-o', path.join(dir, rel), url], LONG);
    if (!r.ok) throw new Error(`No se pudo descargar ${url}`);
  }
  for (const [rel, text] of Object.entries(recipe.templates || {})) fs.writeFileSync(path.join(dir, rel), text);
}

async function installCompose(entry, opts, write, { findFreePort, setupProxy }) {
  const { domain, ssl } = opts;
  const recipe = RECIPES[entry.id];
  const dir = appDir(entry.id);
  // Una carpeta previa puede tener datos (p. ej. fotos de Immich): nunca se pisa.
  if (fs.existsSync(dir)) {
    throw Object.assign(new Error(`Ya existen datos de una instalación anterior en ${dir}. Muévelos o bórralos antes de reinstalar.`), { http: 409 });
  }
  let started = false;
  try {
    const v = await runSafe('docker', ['compose', 'version']);
    if (!v.ok) throw new Error('Hace falta Docker con el plugin Compose (instálalo desde Plugins → Docker).');

    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    await fetchSources(recipe, dir, write);

    const ports = [];
    for (let i = 0; i < recipe.ports; i++) ports.push(await findFreePort((ports[i - 1] || 8099) + 1));
    const webPort = recipe.fixedPort || ports[0];
    const ctx = {
      ports, host: domain || 'localhost',
      url: domain ? `${ssl ? 'https' : 'http'}://${domain}` : `http://localhost:${webPort}`,
      hex: (n) => crypto.randomBytes(n).toString('hex'),
      b64: (n) => crypto.randomBytes(n).toString('base64'),
    };
    const envPath = path.join(dir, '.env');
    const base = recipe.envFrom && fs.existsSync(path.join(dir, recipe.envFrom)) ? fs.readFileSync(path.join(dir, recipe.envFrom), 'utf8') : '';
    fs.writeFileSync(envPath, mergeEnv(base, recipe.env(ctx)), { mode: 0o600 });
    for (const [cmd, args] of recipe.post || []) {
      write(`⏳ ${cmd} ${args.join(' ')}...\n`);
      const r = await runSafe(cmd, args, { cwd: dir, ...LONG });
      if (!r.ok) throw new Error(`${args[0]} falló: ${lastLines(r, 3)}`);
    }
    fs.chmodSync(envPath, 0o600);
    fs.rmSync(path.join(dir, '.env.old'), { force: true });

    // Docker publica puertos saltándose UFW: todo a 127.0.0.1 y se comprueba.
    for (const f of fs.readdirSync(dir).filter((n) => /\.ya?ml$/.test(n))) {
      fs.writeFileSync(path.join(dir, f), bindLocalPorts(fs.readFileSync(path.join(dir, f), 'utf8')));
    }
    const cfg = await compose(entry.id, ['config', '--format', 'json']);
    if (!cfg.ok) throw new Error('La configuración de Compose no es válida: ' + lastLines(cfg, 3));
    const open = exposedPorts(JSON.parse(cfg.stdout));
    if (open.length) throw new Error(`Puertos expuestos a Internet (${open.join(', ')}): no se instala.`);

    write('⏳ Descargando imágenes (puede tardar varios minutos)...\n');
    const pull = await compose(entry.id, ['pull', '--quiet']);
    if (!pull.ok) throw new Error('No se pudieron descargar las imágenes: ' + lastLines(pull, 5));
    write('⏳ Arrancando contenedores...\n');
    started = true;
    const up = await compose(entry.id, ['up', '-d', '--remove-orphans']);
    if (!up.ok) throw new Error('docker compose up falló:\n' + lastLines(up));
    write(`✓ ${entry.name} en marcha en 127.0.0.1:${webPort}.\n`);

    if (domain) await setupProxy(entry.id, domain, webPort, ssl, write);
    queries.insertCatalogInstall.run({ app_id: entry.id, mode: 'compose', domain: domain || null, port: webPort, ref: containerName(entry.id), db_name: null });

    write(`\n✅ ${entry.name} instalado.\n   URL: ${domain ? ctx.url : `http://127.0.0.1:${webPort} (túnel SSH o añade un dominio)`}\n`);
    if (recipe.show) {
      const env = parseEnv(fs.readFileSync(envPath, 'utf8'));
      for (const k of recipe.show) write(`   ${k}: ${env[k] || ''}\n`);
      write(`   ⚠ Guárdalo ahora. Queda también en ${envPath} (solo root).\n`);
    }
    if (entry.note) write(`   ℹ ${entry.note}\n`);
    return 0;
  } catch (e) {
    write(`\n✖ ${e.message}\n⏳ Deshaciendo cambios parciales...\n`);
    if (started) await compose(entry.id, ['down', '-v', '--remove-orphans']).catch(() => {});
    fs.rmSync(dir, { recursive: true, force: true });
    write('✓ Limpieza hecha. Puedes reintentar la instalación.\n');
    return 1;
  }
}

// En marcha = hay contenedores del proyecto y todos están corriendo.
async function isRunning(id, dockerRequest) {
  const filters = encodeURIComponent(JSON.stringify({ label: [`com.docker.compose.project=${containerName(id)}`] }));
  const r = await dockerRequest('GET', `/containers/json?all=1&filters=${filters}`);
  if (r.statusCode >= 400) return false;
  const list = JSON.parse(r.body.toString());
  return list.length > 0 && list.every((c) => c.State === 'running');
}

async function control(id, action) {
  const r = await compose(id, [action]);
  if (!r.ok) throw Object.assign(new Error(`docker compose ${action} falló: ${lastLines(r, 3)}`), { http: 502 });
}

// purgeData: borra también los volúmenes y la carpeta (datos, fotos, .env con secretos).
async function uninstall(id, purgeData, write) {
  write('⏳ Parando y borrando los contenedores...\n');
  if (fs.existsSync(appDir(id))) await compose(id, ['down', '--remove-orphans', ...(purgeData ? ['-v'] : [])]);
  if (purgeData) {
    write(`⏳ Borrando ${appDir(id)}...\n`);
    fs.rmSync(appDir(id), { recursive: true, force: true });
  } else {
    write(`ℹ Los datos se conservan (volúmenes Docker y ${appDir(id)}). Para reinstalar, mueve antes esa carpeta.\n`);
  }
}

module.exports = { installCompose, isRunning, control, uninstall, appDir };
