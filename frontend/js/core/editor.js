// TecXPaneL — editor de código (CodeMirror 5, vendor local, carga bajo demanda)
//
// codeEditor(textarea, { filename, onChange, onSave }) convierte un <textarea> en
// un editor con resaltado, números de línea, búsqueda (Ctrl/Cmd+F) y cierre de
// paréntesis. El textarea sigue siendo la fuente de la verdad (cm.save() en cada
// cambio), así el código que lee `textarea.value` no cambia. Si CodeMirror no
// carga, el textarea queda como estaba.

const BASE = 'vendor/codemirror/';
const V = '?v=5.65.21';
const SCRIPTS = [
  'codemirror.min.js',
  'addon/edit/matchbrackets.min.js', 'addon/edit/closebrackets.min.js', 'addon/selection/active-line.min.js',
  'addon/search/searchcursor.min.js', 'addon/dialog/dialog.min.js', 'addon/search/search.min.js',
  'addon/comment/comment.min.js', 'addon/mode/simple.min.js',
  'mode/xml/xml.min.js', 'mode/javascript/javascript.min.js', 'mode/css/css.min.js', 'mode/htmlmixed/htmlmixed.min.js',
  'mode/clike/clike.min.js', 'mode/php/php.min.js', 'mode/python/python.min.js', 'mode/shell/shell.min.js',
  'mode/yaml/yaml.min.js', 'mode/nginx/nginx.min.js', 'mode/properties/properties.min.js', 'mode/sql/sql.min.js',
  'mode/markdown/markdown.min.js', 'mode/dockerfile/dockerfile.min.js', 'mode/toml/toml.min.js',
];
const STYLES = ['codemirror.min.css', 'addon/dialog/dialog.min.css'];

let loading = null;
function loadCodeMirror() {
  if (window.CodeMirror) return Promise.resolve();
  if (!loading) {
    for (const href of STYLES) {
      const l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = BASE + href + V;
      document.head.appendChild(l);
    }
    // En orden: los modos dependen del núcleo y algunos de otros modos.
    loading = SCRIPTS.reduce((p, src) => p.then(() => new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = BASE + src + V;
      s.onload = resolve;
      s.onerror = () => reject(new Error('No se pudo cargar ' + src));
      document.head.appendChild(s);
    })), Promise.resolve()).catch((e) => { loading = null; throw e; });
  }
  return loading;
}

const BY_EXT = {
  js: 'javascript', mjs: 'javascript', cjs: 'javascript', ts: 'text/typescript', jsx: 'jsx',
  json: { name: 'javascript', json: true },
  html: 'htmlmixed', htm: 'htmlmixed', vue: 'htmlmixed', svg: 'xml', xml: 'xml',
  css: 'css', scss: 'text/x-scss', less: 'text/x-less',
  php: 'application/x-httpd-php', py: 'python',
  sh: 'shell', bash: 'shell', zsh: 'shell',
  yml: 'yaml', yaml: 'yaml', toml: 'toml', ini: 'properties', conf: 'nginx', env: 'properties',
  sql: 'text/x-mysql', md: 'markdown', markdown: 'markdown',
  c: 'text/x-csrc', h: 'text/x-csrc', cpp: 'text/x-c++src', java: 'text/x-java', go: 'text/x-go',
};

// Modo de CodeMirror según el nombre del fichero (".env.production", "Dockerfile", "nginx.conf"…).
export function modeFor(filename = '') {
  const name = String(filename).split('/').pop().toLowerCase();
  if (name === 'dockerfile' || name.startsWith('dockerfile.')) return 'dockerfile';
  if (name === '.env' || name.startsWith('.env.') || name.endsWith('.env')) return 'properties';
  if (name === '.htaccess') return 'nginx';
  const ext = name.includes('.') ? name.split('.').pop() : '';
  return BY_EXT[ext] || null;
}

// Textos del cuadro de búsqueda/reemplazo (addon search) en español.
const PHRASES = {
  'Search:': 'Buscar:', '(Use /re/ syntax for regexp search)': '(usa /re/ para expresiones regulares)',
  'Replace:': 'Reemplazar:', 'Replace all:': 'Reemplazar todo:', 'With:': 'Por:',
  'Replace?': '¿Reemplazar?', 'Yes': 'Sí', 'No': 'No', 'All': 'Todos', 'Stop': 'Parar',
  'Search for:': 'Buscar:', 'Jump to line:': 'Ir a la línea:',
};

export async function codeEditor(textarea, { filename = '', onChange, onSave } = {}) {
  if (!textarea) return null;
  try { await loadCodeMirror(); } catch (_) { return null; }
  if (!textarea.isConnected) return null; // el modal se cerró mientras cargaba
  const save = () => { if (onSave) onSave(); };
  const cm = window.CodeMirror.fromTextArea(textarea, {
    mode: modeFor(filename),
    theme: 'txpl',
    lineNumbers: true,
    lineWrapping: false,
    indentUnit: 2,
    tabSize: 2,
    indentWithTabs: false,
    matchBrackets: true,
    autoCloseBrackets: true,
    styleActiveLine: true,
    phrases: PHRASES,
    extraKeys: {
      'Ctrl-S': save, 'Cmd-S': save,
      'Ctrl-/': 'toggleComment', 'Cmd-/': 'toggleComment',
      Tab: (c) => (c.somethingSelected() ? c.indentSelection('add') : c.replaceSelection('  ', 'end')),
    },
  });
  cm.on('change', () => { cm.save(); if (onChange) onChange(); });
  textarea._cm = cm;
  setTimeout(() => { cm.refresh(); cm.focus(); }, 0); // el modal recién abierto aún no tenía tamaño
  return cm;
}

// Cambia el contenido desde código (p. ej. restaurar una versión anterior).
export function setCodeValue(textarea, text) {
  if (!textarea) return;
  if (textarea._cm) textarea._cm.setValue(text); else textarea.value = text;
}
