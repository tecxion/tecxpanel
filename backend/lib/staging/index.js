'use strict';

// ============================================================
//  TecXPaneL — Staging de sitios (helpers puros)
//
//  Un staging es una copia de un sitio en otro dominio para probar cambios
//  sin tocar la web real; luego se "publica" (sus ficheros pasan a
//  producción). Aquí: adaptar wp-config.php, marcar el vhost como noindex
//  y la lista de ficheros que producción conserva al publicar.
// ============================================================

// Al publicar, producción conserva su configuración y lo que han subido sus
// usuarios desde que se creó el staging (las subidas se fusionan, gana producción).
const PRESERVE_FILES = ['wp-config.php', '.env'];
const MERGE_DIRS = ['wp-content/uploads'];

const reDefine = (key) => new RegExp(`define\\(\\s*['"]${key}['"]\\s*,\\s*(['"])((?:\\\\.|(?!\\1).)*)\\1\\s*\\)`);

// Nombre de la base de datos que usa un wp-config.php (o null).
function wpDbName(text) {
  const m = reDefine('DB_NAME').exec(String(text || ''));
  return m ? m[2] : null;
}

// Escapa para meter un valor dentro de comillas simples de PHP.
const phpStr = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

// Adapta el wp-config.php de la copia: su propia base de datos y su propio dominio
// (WP_HOME/WP_SITEURL, con http o https según cómo llegue la visita) para que el
// staging no redirija a producción ni escriba en su base de datos.
function wpConfigForStaging(text, { name, user, password, host }) {
  let out = String(text);
  for (const [key, val] of [['DB_NAME', name], ['DB_USER', user], ['DB_PASSWORD', password], ['DB_HOST', 'localhost']]) {
    const def = `define( '${key}', ${phpStr(val)} )`;
    out = reDefine(key).test(out) ? out.replace(reDefine(key), def) : out;
  }
  out = out.replace(/^.*define\(\s*['"]WP_(HOME|SITEURL)['"].*$\n?/gm, '');
  const url = `( ( ! empty( $_SERVER['HTTPS'] ) && $_SERVER['HTTPS'] !== 'off' ) ? 'https' : 'http' ) . ${phpStr('://' + host)}`;
  const block = `// TecXPaneL staging: este sitio es una copia de pruebas.\ndefine( 'WP_HOME', ${url} );\ndefine( 'WP_SITEURL', ${url} );\n`;
  return out.replace(/<\?php\s*\n?/, (m) => `${m.trimEnd()}\n${block}`);
}

// Marca todos los bloques server{} del vhost como "no indexar" para que Google
// no publique la copia de pruebas.
const NOINDEX = '    add_header X-Robots-Tag "noindex, nofollow" always;\n';
const withNoindex = (conf) => String(conf).replace(/server\s*\{\n/g, (m) => m + NOINDEX);

// Nombre de la base clonada para el staging (válido para RE_APP_NAME: ≤40, [A-Za-z0-9_-]).
const stagingDbName = (name) => `${String(name).slice(0, 36)}_stg`;

module.exports = { PRESERVE_FILES, MERGE_DIRS, wpDbName, wpConfigForStaging, withNoindex, stagingDbName, NOINDEX };
