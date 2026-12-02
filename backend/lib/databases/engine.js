'use strict';

// ============================================================
//  TecXPaneL — Bases de datos (efectos)
//
//  Ejecutar SQL como administrador en MySQL/MariaDB y PostgreSQL, crear una
//  base con su usuario, volcarla, restaurarla y clonarla. Lo usan
//  routes/databases.js, el catálogo y el staging de sitios.
//  SEGURIDAD: el SQL viaja por STDIN y las contraseñas por env (MYSQL_PWD /
//  PGPASSWORD), nunca en argv, así no aparecen en `ps aux`.
// ============================================================

const fs = require('fs');
const { runInput } = require('../common/run');
const { RE_APP_NAME, RE_DB_USER } = require('../validators');
const { encryptSecret, decryptSecret, genPassword } = require('../crypto');
const { queries } = require('../../database');

const PATH = () => process.env.PATH || '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin';
const httpError = (status, msg) => Object.assign(new Error(msg), { http: status });

// Ejecuta SQL en MySQL/MariaDB probando varios métodos de autenticación:
// 1) socket root · 2) sudo auth_socket · 3) /etc/mysql/debian.cnf · 4) MYSQL_ROOT_PASSWORD
// del .env. Devuelve además `.method` para diagnóstico.
async function mysqlExec(sql) {
  const attempts = [
    { method: 'root-socket', cmd: 'mysql', args: [], env: {} },
    { method: 'sudo-socket', cmd: 'sudo',  args: ['-n', 'mysql'], env: {} },
  ];
  if (fs.existsSync('/etc/mysql/debian.cnf')) {
    attempts.push({ method: 'debian-maint', cmd: 'sudo', args: ['-n', 'mysql', '--defaults-file=/etc/mysql/debian.cnf'], env: {} });
  }
  if (process.env.MYSQL_ROOT_PASSWORD) {
    attempts.push({ method: 'env-password', cmd: 'mysql', args: ['-u', 'root'], env: { MYSQL_PWD: process.env.MYSQL_ROOT_PASSWORD } });
  }
  let last = null;
  for (const a of attempts) {
    const r = await runInput(a.cmd, a.args, sql, { env: { PATH: PATH(), ...a.env }, timeout: 60_000 });
    if (r.ok) { r.method = a.method; return r; }
    last = { ...r, method: a.method };
  }
  return last || { ok: false, stdout: '', stderr: 'sin métodos de acceso disponibles', method: 'none' };
}

// Ejecuta SQL en PostgreSQL como 'postgres' (peer auth con sudo), SQL por stdin.
function pgExec(sql) {
  return runInput('sudo', ['-n', '-u', 'postgres', 'psql', '-v', 'ON_ERROR_STOP=1'], sql, { env: { PATH: PATH() }, timeout: 60_000 });
}

// Duplica la comilla simple (defensa en profundidad: el validador ya rechaza ').
const sqlLit = (s) => String(s).replace(/'/g, "''");

// Password aceptada: 8..128 imprimibles, sin comillas/backticks/;/\ ni control.
const isSafePassword = (p) => typeof p === 'string' && p.length >= 8 && p.length <= 128 && /^[!-~]+$/.test(p) && !/['"`;\\]/.test(p);

// Crea base + usuario (contraseña dada o aleatoria) y la registra cifrada en el panel.
// Devuelve { id, user, password }. Lanza errores con `.http`.
async function createDatabase({ name, type = 'mysql', user, password }) {
  if (!RE_APP_NAME.test(name || '')) throw httpError(400, 'Nombre inválido');
  if (!['mysql', 'postgresql'].includes(type)) throw httpError(400, 'Tipo inválido');
  if (queries.getDatabaseByName.get(name)) throw httpError(409, 'Ya existe');
  const dbUser = (user && user.trim()) ? user.trim() : `txpl_${name}`;
  if (!RE_DB_USER.test(dbUser)) throw httpError(400, 'Usuario inválido (solo letras, números y _, máx 32)');
  if (password && !isSafePassword(String(password))) throw httpError(400, 'Contraseña inválida (8-128 caracteres imprimibles, sin comillas, backticks, ;, \\)');
  const dbPass = password ? String(password) : genPassword(24);
  const pw = sqlLit(dbPass);

  if (type === 'mysql') {
    const r = await mysqlExec([
      `CREATE DATABASE IF NOT EXISTS \`${name}\`;`,
      `CREATE USER IF NOT EXISTS '${dbUser}'@'localhost' IDENTIFIED BY '${pw}';`,
      `ALTER USER '${dbUser}'@'localhost' IDENTIFIED BY '${pw}';`,
      `GRANT ALL PRIVILEGES ON \`${name}\`.* TO '${dbUser}'@'localhost';`,
      'FLUSH PRIVILEGES;',
    ].join('\n'));
    if (!r.ok) {
      const detail = (r.stderr || '').split('\n').find((l) => /error|denied|not found|command/i.test(l)) || (r.stderr || '').split('\n')[0] || 'fallo desconocido';
      throw httpError(500, `Error MySQL [${r.method || 'sin-metodo'}]: ${detail} — usa GET /api/databases/mysql/status para diagnosticar (auth_socket, sudo o MYSQL_ROOT_PASSWORD en .env).`);
    }
  } else {
    const r = await pgExec(
      `DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${dbUser}') THEN CREATE ROLE "${dbUser}" LOGIN PASSWORD '${pw}'; ELSE ALTER ROLE "${dbUser}" WITH PASSWORD '${pw}'; END IF; END $$;\n` +
      `SELECT 'CREATE DATABASE "${name}" OWNER "${dbUser}"' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '${name}') \\gexec\n`,
    );
    if (!r.ok) throw httpError(500, 'Error PostgreSQL: ' + ((r.stderr || '').split('\n')[0] || 'fallo desconocido'));
  }
  const info = queries.insertDatabase.run({ name, type, db_user: dbUser, db_password: encryptSecret(dbPass), status: 'active' });
  return { id: info.lastInsertRowid, user: dbUser, password: dbPass };
}

// Credenciales de una base registrada (env para el cliente de línea de comandos).
function clientEnv(db) {
  const pass = decryptSecret(db.db_password);
  if (pass === '(no descifrable)') throw httpError(500, 'No se pudo descifrar la contraseña');
  return { PATH: PATH(), ...(db.type === 'mysql' ? { MYSQL_PWD: pass } : { PGPASSWORD: pass }) };
}

// Volcado SQL de una base registrada. → { ok, stdout, stderr }
function dumpDatabase(db) {
  const opts = { env: clientEnv(db), timeout: 0, maxBuffer: 256 * 1024 * 1024 };
  return db.type === 'mysql'
    ? runInput('mysqldump', ['-u', db.db_user, '-h', '127.0.0.1', '--single-transaction', '--quick', db.name], '', opts)
    : runInput('pg_dump', ['-U', db.db_user, '-h', '127.0.0.1', '--no-owner', db.name], '', opts);
}

// Carga SQL en una base registrada. → { ok, stdout, stderr }
function restoreDatabase(db, sql) {
  const opts = { env: clientEnv(db), timeout: 0, maxBuffer: 256 * 1024 * 1024 };
  return db.type === 'mysql'
    ? runInput('mysql', ['-u', db.db_user, '-h', '127.0.0.1', db.name], sql, opts)
    : runInput('psql', ['-U', db.db_user, '-h', '127.0.0.1', '-d', db.name, '-v', 'ON_ERROR_STOP=1'], sql, opts);
}

// Clona una base registrada en otra nueva `newName` (mismo motor, usuario propio).
// Si la copia falla, borra la base a medias. → { id, name, user, password }
async function cloneDatabase(src, newName) {
  const created = await createDatabase({ name: newName, type: src.type });
  const dst = queries.getDatabase.get(created.id);
  const dump = await dumpDatabase(src);
  const load = dump.ok ? await restoreDatabase(dst, dump.stdout) : dump;
  if (!load.ok) {
    await dropDatabase(dst);
    throw httpError(500, 'No se pudo copiar la base de datos: ' + ((load.stderr || '').split('\n').filter(Boolean)[0] || 'error'));
  }
  return { id: created.id, name: newName, user: created.user, password: created.password };
}

// Borra base + usuario y su registro en el panel.
async function dropDatabase(db) {
  if (db.type === 'mysql') await mysqlExec(`DROP DATABASE IF EXISTS \`${db.name}\`;\nDROP USER IF EXISTS '${db.db_user}'@'localhost';`);
  else await pgExec(`DROP DATABASE IF EXISTS "${db.name}";\nDROP ROLE IF EXISTS "${db.db_user}";`);
  queries.deleteDatabase.run(db.id);
}

module.exports = {
  mysqlExec, pgExec, sqlLit, isSafePassword,
  createDatabase, dumpDatabase, restoreDatabase, cloneDatabase, dropDatabase,
};
