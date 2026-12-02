// TecXPaneL — DNS: registros en Cloudflare / IONOS con su API (credenciales en /ssl/dns-providers,
// las mismas que usa el certificado wildcard).

let dnsProviders = [];
let dnsProvider = '';
let dnsZones = [];
let dnsZone = null;
let dnsRecords = [];
let dnsEditing = null;

const DNS_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'CAA'];
const dnsUrl = (rest = '') => `/dns-ext/${encodeURIComponent(dnsProvider)}/zones${rest}`;

async function loadDns() {
  const r = await req('GET', '/ssl/dns-providers');
  if (!r || r.error) { document.getElementById('dns-body').innerHTML = emptyState('alert-triangle', esc(r?.error || 'No se pudo cargar')); return; }
  dnsProviders = r.providers;
  const configured = dnsProviders.filter((p) => p.configured);
  if (!configured.length) return dnsRenderSetup();
  if (!configured.some((p) => p.id === dnsProvider)) dnsProvider = configured[0].id;
  await dnsLoadZones();
}

function dnsRenderSetup() {
  dnsProvider = '';
  document.getElementById('dns-body').innerHTML = `
    <p style="font-size:13px;margin-bottom:10px">Conecta la cuenta donde están tus dominios. La credencial se comprueba con el proveedor y se guarda cifrada.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <select id="dns-setup-provider" onchange="document.getElementById('dns-setup-help').textContent=dnsHelp(this.value)">${dnsProviders.map((p) => `<option value="${esc(p.id)}">${esc(p.label)}</option>`).join('')}</select>
      <input type="password" id="dns-setup-token" placeholder="Credencial de la API" style="flex:1;min-width:220px" autocomplete="off">
      <button class="btn btn-primary" onclick="dnsSaveProvider()"><i class="ti ti-key"></i> Conectar</button>
      ${dnsProviders.some((p) => p.configured) ? '<button class="btn" onclick="loadDns()">Cancelar</button>' : ''}
    </div>
    <p id="dns-setup-help" style="color:var(--text-muted);font-size:12px;margin-top:6px">${esc(dnsHelp(dnsProviders[0]?.id))}</p>`;
}

const dnsHelp = (id) => dnsProviders.find((p) => p.id === id)?.help || '';

async function dnsSaveProvider() {
  const provider = document.getElementById('dns-setup-provider').value;
  const token = document.getElementById('dns-setup-token').value.trim();
  if (!token) { toast('Pega la credencial de la API', 'error'); return; }
  const r = await req('PUT', `/ssl/dns-providers/${encodeURIComponent(provider)}`, { token });
  if (!r?.success) { toast(r?.error || 'No se pudo guardar la credencial', 'error'); return; }
  toast('Cuenta conectada', 'success');
  dnsProvider = provider;
  loadDns();
}

async function dnsLoadZones() {
  document.getElementById('dns-body').innerHTML = '<i class="ti ti-loader-2 ti-spin"></i> Cargando dominios…';
  const r = await req('GET', dnsUrl());
  if (!r || r.error) { dnsRenderHeader(); document.getElementById('dns-records').innerHTML = emptyState('alert-triangle', esc(r?.error || 'No se pudieron cargar los dominios')); return; }
  dnsZones = r.zones;
  if (!dnsZones.some((z) => z.id === dnsZone?.id)) dnsZone = dnsZones[0] || null;
  dnsRenderHeader();
  if (dnsZone) await dnsLoadRecords();
  else document.getElementById('dns-records').innerHTML = emptyState('world', 'Esta cuenta no tiene dominios');
}

function dnsRenderHeader() {
  const configured = dnsProviders.filter((p) => p.configured);
  document.getElementById('dns-body').innerHTML = `
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px">
      <select onchange="dnsPickProvider(this.value)" aria-label="Proveedor">${configured.map((p) => `<option value="${esc(p.id)}"${p.id === dnsProvider ? ' selected' : ''}>${esc(p.label)}</option>`).join('')}</select>
      <select onchange="dnsPickZone(this.value)" aria-label="Dominio" style="min-width:200px">${dnsZones.map((z) => `<option value="${esc(z.id)}"${z.id === dnsZone?.id ? ' selected' : ''}>${esc(z.name)}</option>`).join('')}</select>
      <input type="search" id="dns-filter" placeholder="Filtrar registros" oninput="dnsRenderRecords()" style="flex:1;min-width:160px">
      <button class="btn btn-sm" onclick="dnsLoadZones()" title="Actualizar"><i class="ti ti-refresh"></i></button>
      <button class="btn btn-sm" onclick="dnsRenderSetup()" title="Conectar otra cuenta"><i class="ti ti-key"></i> Cuentas</button>
    </div>
    <div id="dns-records"></div>
    <div id="dns-form" style="margin-top:1.25rem;padding-top:1rem;border-top:1px solid var(--border)"></div>`;
}

function dnsPickProvider(p) { dnsProvider = p; dnsZone = null; dnsLoadZones(); }
function dnsPickZone(id) { dnsZone = dnsZones.find((z) => z.id === id) || null; dnsLoadRecords(); }

async function dnsLoadRecords() {
  const box = document.getElementById('dns-records');
  box.innerHTML = '<i class="ti ti-loader-2 ti-spin"></i> Cargando registros…';
  const r = await req('GET', dnsUrl(`/${encodeURIComponent(dnsZone.id)}/records`));
  if (!r || r.error) { box.innerHTML = emptyState('alert-triangle', esc(r?.error || 'No se pudieron cargar los registros')); return; }
  dnsRecords = r.records.sort((a, b) => a.name.localeCompare(b.name) || a.type.localeCompare(b.type));
  dnsEditing = null;
  dnsRenderRecords();
  dnsRenderForm();
}

// Nombre corto dentro de la zona: "www.tienda.es" → "www", "tienda.es" → "@".
const dnsShort = (name) => (name === dnsZone.name ? '@' : name.endsWith('.' + dnsZone.name) ? name.slice(0, -dnsZone.name.length - 1) : name);

function dnsRenderRecords() {
  const q = (document.getElementById('dns-filter')?.value || '').toLowerCase();
  const list = dnsRecords.filter((r) => !q || `${r.type} ${r.name} ${r.content}`.toLowerCase().includes(q));
  const cf = dnsProvider === 'cloudflare';
  const rows = list.map((r) => `<tr>
      <td><span class="badge">${esc(r.type)}</span></td>
      <td style="word-break:break-all">${esc(dnsShort(r.name))}</td>
      <td style="word-break:break-all;max-width:380px"><code>${esc(r.content)}</code>${r.type === 'MX' ? ` <span style="color:var(--text-muted)">prio ${esc(String(r.prio))}</span>` : ''}</td>
      <td>${r.ttl === 1 ? 'auto' : esc(String(r.ttl))}</td>
      ${cf ? `<td>${r.proxied ? '<i class="ti ti-cloud" title="Pasa por el proxy de Cloudflare" style="color:var(--accent)"></i>' : ''}</td>` : ''}
      <td style="white-space:nowrap">${r.editable ? `<button class="btn btn-sm" onclick="dnsEdit('${esc(r.id)}')" title="Editar"><i class="ti ti-pencil"></i></button> <button class="btn btn-sm btn-danger" onclick="dnsDelete('${esc(r.id)}')" title="Borrar"><i class="ti ti-trash"></i></button>` : '<span style="color:var(--text-muted);font-size:12px">solo lectura</span>'}</td>
    </tr>`).join('');
  document.getElementById('dns-records').innerHTML = list.length ? `<div class="table-wrap"><table>
      <thead><tr><th>Tipo</th><th>Nombre</th><th>Contenido</th><th>TTL</th>${cf ? '<th>Proxy</th>' : ''}<th></th></tr></thead>
      <tbody>${rows}</tbody></table></div>` : emptyState('search', q ? 'Ningún registro coincide' : 'Este dominio no tiene registros');
}

function dnsRenderForm() {
  const e = dnsEditing && dnsRecords.find((r) => r.id === dnsEditing);
  const cf = dnsProvider === 'cloudflare';
  document.getElementById('dns-form').innerHTML = `
    <div class="card-title" style="font-size:14px;margin-bottom:.75rem"><i class="ti ti-${e ? 'pencil' : 'plus'}"></i> ${e ? `Editar ${esc(e.type)} ${esc(dnsShort(e.name))}` : 'Añadir registro'}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <select id="dns-f-type" onchange="dnsFormType()" ${e ? 'disabled' : ''} aria-label="Tipo">${DNS_TYPES.map((t) => `<option${t === (e?.type || 'A') ? ' selected' : ''}>${t}</option>`).join('')}</select>
      <input type="text" id="dns-f-name" placeholder="Nombre (www, @…)" value="${e ? esc(dnsShort(e.name)) : ''}" ${e ? 'disabled' : ''} style="width:160px" aria-label="Nombre">
      <input type="text" id="dns-f-content" placeholder="Contenido" value="${e ? esc(e.content) : ''}" style="flex:1;min-width:200px" aria-label="Contenido">
      <input type="number" id="dns-f-prio" placeholder="Prioridad" value="${e ? esc(String(e.prio)) : '10'}" min="0" max="65535" style="width:100px" aria-label="Prioridad">
      <input type="number" id="dns-f-ttl" placeholder="TTL" value="${e && e.ttl !== 1 ? esc(String(e.ttl)) : '3600'}" min="60" max="86400" style="width:100px" aria-label="TTL en segundos">
      ${cf ? `<label id="dns-f-proxied-wrap" style="display:flex;align-items:center;gap:6px;font-size:13px"><input type="checkbox" id="dns-f-proxied"${e?.proxied ? ' checked' : ''}> Proxy Cloudflare</label>` : ''}
      <button class="btn btn-primary" onclick="dnsSave()"><i class="ti ti-device-floppy"></i> ${e ? 'Guardar' : 'Añadir'}</button>
      ${e ? '<button class="btn" onclick="dnsCancelEdit()">Cancelar</button>' : `<button class="btn" onclick="dnsUseServerIp()" title="Rellena la IP pública de este servidor"><i class="ti ti-server"></i> IP de este servidor</button>`}
    </div>
    <p id="dns-f-hint" style="color:var(--text-muted);font-size:12px;margin-top:6px"></p>`;
  dnsFormType();
}

const DNS_HINTS = {
  A: 'IPv4 a la que apunta el nombre. Usa «IP de este servidor» para alojar aquí la web.',
  AAAA: 'IPv6 a la que apunta el nombre.',
  CNAME: 'Alias de otro nombre (p. ej. www → tienda.es). No vale en la raíz (@).',
  MX: 'Servidor de correo del dominio (p. ej. mail.tienda.es) y su prioridad (menor = preferente).',
  TXT: 'Texto libre: SPF, DKIM, DMARC o verificaciones de Google y otros.',
  CAA: 'Qué autoridades pueden emitir certificados: 0 issue "letsencrypt.org".',
};

function dnsFormType() {
  const t = document.getElementById('dns-f-type').value;
  document.getElementById('dns-f-prio').style.display = t === 'MX' ? '' : 'none';
  const px = document.getElementById('dns-f-proxied-wrap');
  if (px) px.style.display = ['A', 'AAAA', 'CNAME'].includes(t) ? 'flex' : 'none';
  document.getElementById('dns-f-hint').textContent = DNS_HINTS[t] || '';
}

function dnsUseServerIp() {
  if (!window.serverIp) { toast('No se conoce la IP pública del servidor', 'error'); return; }
  document.getElementById('dns-f-type').value = window.serverIp.includes(':') ? 'AAAA' : 'A';
  document.getElementById('dns-f-content').value = window.serverIp;
  dnsFormType();
}

function dnsEdit(id) { dnsEditing = id; dnsRenderForm(); document.getElementById('dns-f-content').focus(); }
function dnsCancelEdit() { dnsEditing = null; dnsRenderForm(); }

async function dnsSave() {
  const v = (id) => document.getElementById(id)?.value;
  const body = {
    type: v('dns-f-type'), name: v('dns-f-name'), content: v('dns-f-content').trim(),
    ttl: Number(v('dns-f-ttl')), prio: Number(v('dns-f-prio')), proxied: !!document.getElementById('dns-f-proxied')?.checked,
  };
  const path = dnsUrl(`/${encodeURIComponent(dnsZone.id)}/records${dnsEditing ? '/' + encodeURIComponent(dnsEditing) : ''}`);
  const r = await req(dnsEditing ? 'PUT' : 'POST', path, body);
  if (!r?.success) { toast(r?.error || 'No se pudo guardar el registro', 'error'); return; }
  toast(dnsEditing ? 'Registro actualizado' : 'Registro añadido', 'success');
  dnsLoadRecords();
}

async function dnsDelete(id) {
  const rec = dnsRecords.find((r) => r.id === id);
  if (!rec || !confirm(`¿Borrar el registro ${rec.type} ${dnsShort(rec.name)} → ${rec.content}?\nSi algo depende de él (web, correo) dejará de funcionar.`)) return;
  const r = await req('DELETE', dnsUrl(`/${encodeURIComponent(dnsZone.id)}/records/${encodeURIComponent(id)}`));
  if (!r?.success) { toast(r?.error || 'No se pudo borrar', 'error'); return; }
  toast('Registro borrado', 'success');
  dnsLoadRecords();
}

Object.assign(window, {
  loadDns, dnsRenderSetup, dnsHelp, dnsSaveProvider, dnsLoadZones, dnsPickProvider, dnsPickZone,
  dnsRenderRecords, dnsFormType, dnsUseServerIp, dnsEdit, dnsCancelEdit, dnsSave, dnsDelete,
});
