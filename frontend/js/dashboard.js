// TecXPaneL — dashboard (sparklines, stats WebSocket, servicios, procesos)

// ── Sparkline Charts (Dashboard) ──────────────────────────────
const maxSamples = 30;
const cpuHistory = [];
const memHistory = [];
const netRxHistory = [];
const netTxHistory = [];

// drawSparkline: dibuja un mini-gráfico de líneas (CPU/RAM/red) en un <canvas>.
function drawSparkline(canvasId, data, color, isNet = false, data2 = null) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;

  const dpr = window.devicePixelRatio || 1;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);

  ctx.clearRect(0, 0, w, h);
  if (data.length < 2) return;

  let maxVal = 100;
  if (isNet) {
    maxVal = Math.max(...data, ...(data2 || []), 1024 * 1024); // Mínimo 1MB/s (auto-escala dinámicamente)
  }

  const drawLine = (values, lineColor, fillColor) => {
    ctx.beginPath();
    const getX = (i) => (i / (maxSamples - 1)) * w;
    const getY = (val) => h - (val / maxVal) * (h - 4) - 2;

    ctx.moveTo(getX(0), getY(values[0]));
    for (let i = 1; i < values.length; i++) {
      ctx.lineTo(getX(i), getY(values[i]));
    }

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.lineTo(getX(values.length - 1), h);
    ctx.lineTo(getX(0), h);
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();
  };

  if (isNet && data2) {
    drawLine(data, 'rgba(100, 172, 255, 1)', 'rgba(100, 172, 255, 0.1)'); // RX (blue)
    drawLine(data2, 'rgba(232, 160, 32, 1)', 'rgba(232, 160, 32, 0.05)'); // TX (orange)
  } else {
    drawLine(data, color, color.replace(', 1)', ', 0.15)'));
  }
}

// ── Stats WebSocket ───────────────────────────────────────────
// connectStatsWS: abre el WebSocket /ws/stats y actualiza los gráficos en vivo.
// Antes había un bug: onclose reprogramaba una reconexión cada 5 s SIEMPRE,
// así que tras logout (o backend caído) el navegador seguía pegando al servidor
// eternamente con el token viejo. Ahora hay un flag wsShouldConnect y backoff
// exponencial 5→60 s. doLogout() debe llamar a disconnectStatsWS().
let wsShouldConnect = false;
let wsBackoffMs = 5000;
function connectStatsWS() {
  wsShouldConnect = true;
  wsBackoffMs = 5000;
  openStatsWS();
}
function disconnectStatsWS() {
  wsShouldConnect = false;
  try { statsWS && statsWS.close(); } catch (_) {}
  statsWS = null;
}
function openStatsWS() {
  if (!wsShouldConnect || !TOKEN) return;
  const wsProto = location.protocol === 'https:' ? 'wss' : 'ws';
  const wsUrl = `${wsProto}://${location.host}/ws/stats?token=${TOKEN}`;
  statsWS = new WebSocket(wsUrl);

  statsWS.onerror = () => { /* onclose se dispara después con el detalle */ };
  statsWS.onopen  = () => { wsBackoffMs = 5000; };

  statsWS.onmessage = (e) => {
    const d = JSON.parse(e.data);
    if (d.type !== 'stats') return;

    // CPU (borde rojo pulsante en la tarjeta si >90% para dar señal visual)
    document.getElementById('cpu-val').textContent = d.cpu;
    document.getElementById('cpu-bar').style.width = d.cpu + '%';
    document.getElementById('cpu-bar').style.background = d.cpu > 80 ? 'var(--red)' : d.cpu > 60 ? 'var(--yellow)' : 'var(--accent)';
    document.querySelector('.stat-card.cpu')?.classList.toggle('alert', d.cpu > 90);

    cpuHistory.push(d.cpu);
    if (cpuHistory.length > maxSamples) cpuHistory.shift();
    drawSparkline('cpu-chart', cpuHistory, 'rgba(232, 160, 32, 1)');

    // MEM
    document.getElementById('mem-val').textContent = d.memory.percent;
    document.getElementById('mem-bar').style.width = d.memory.percent + '%';
    document.getElementById('mem-detail').textContent = `${fmtBytes(d.memory.used)} / ${fmtBytes(d.memory.total)}`;

    memHistory.push(d.memory.percent);
    if (memHistory.length > maxSamples) memHistory.shift();
    drawSparkline('mem-chart', memHistory, 'rgba(90, 200, 250, 1)');

    // NET
    document.getElementById('net-rx').textContent = fmtBytes(d.network.rx) + '/s';
    document.getElementById('net-tx').textContent = fmtBytes(d.network.tx) + '/s';

    netRxHistory.push(d.network.rx);
    netTxHistory.push(d.network.tx);
    if (netRxHistory.length > maxSamples) netRxHistory.shift();
    if (netTxHistory.length > maxSamples) netTxHistory.shift();
    drawSparkline('net-chart', netRxHistory, '', true, netTxHistory);
  };

  statsWS.onclose = () => {
    if (!wsShouldConnect) return;              // logout: no reconectar
    setTimeout(openStatsWS, wsBackoffMs);
    wsBackoffMs = Math.min(wsBackoffMs * 2, 60_000);
  };
}

// ── Dashboard ─────────────────────────────────────────────────
// loadDashboard: carga las tarjetas del panel principal (stats y resúmenes).
// Corre en paralelo /system/stats + /system/ip + /system/versions (los dos
// últimos son informativos y no bloquean si fallan).
async function loadDashboard() {
  const [data, ipData, verData] = await Promise.all([
    req('GET', '/system/stats'),
    req('GET', '/system/ip').catch(() => null),
    req('GET', '/system/versions').catch(() => null),
  ]);
  loadMetricsHistory(historyRange);
  if (!data) return;

  // Disco: tarjeta principal muestra "/" y debajo listamos el resto si los hay.
  const disks = Array.isArray(data.disk) ? data.disk : [];
  const mainDisk = disks.find(d => d.mount === '/') || disks[0];
  if (mainDisk) {
    document.getElementById('disk-val').textContent = Math.round(mainDisk.percent);
    document.getElementById('disk-bar').style.width = mainDisk.percent + '%';
    const extras = disks.filter(d => d !== mainDisk);
    const extraHtml = extras.length ? extras.map(d =>
      `<div style="font-size:10px;color:var(--text-muted);margin-top:2px">${esc(d.mount)}: ${fmtBytes(d.used)} / ${fmtBytes(d.size)} (${Math.round(d.percent)}%)</div>`
    ).join('') : '';
    document.getElementById('disk-detail').innerHTML =
      `${fmtBytes(mainDisk.used)} / ${fmtBytes(mainDisk.size)}` + extraHtml;
  }

  const os = data.os;
  document.getElementById('server-hostname').textContent = os.hostname;
  document.getElementById('uptime-display').textContent = `↑ ${Math.floor(os.uptime / 3600)}h ${Math.floor((os.uptime % 3600) / 60)}m`;

  const osGrid = document.getElementById('os-info');
  const items = [
    { icon: 'ti-server', label: 'Hostname', value: os.hostname },
    { icon: 'ti-brand-ubuntu', label: 'Sistema', value: `${os.distro}${os.release ? ' ' + os.release : ''}` },
    { icon: 'ti-cpu', label: 'Arquitectura', value: os.arch },
    { icon: 'ti-clock', label: 'Uptime', value: `${Math.floor(os.uptime / 3600)}h ${Math.floor((os.uptime % 3600)/60)}m` },
  ];
  if (ipData?.ip) items.push({ icon: 'ti-world', label: 'IP pública', value: ipData.ip });
  if (verData) {
    if (verData.node)   items.push({ icon: 'ti-brand-nodejs',  label: 'Node.js', value: verData.node });
    if (verData.nginx)  items.push({ icon: 'ti-layout',        label: 'Nginx',   value: verData.nginx });
    if (verData.php)    items.push({ icon: 'ti-brand-php',     label: 'PHP-FPM', value: verData.php });
    if (verData.docker) items.push({ icon: 'ti-brand-docker',  label: 'Docker',  value: verData.docker });
  }
  osGrid.innerHTML = items.map(i => `
    <div style="background:var(--bg-card2);border-radius:var(--radius-sm);padding:12px;border:1px solid var(--border)">
      <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px;display:flex;align-items:center;gap:6px">
        <i class="ti ${i.icon}" style="font-size:14px;color:var(--accent)"></i>${i.label}
      </div>
      <div style="font-size:14px;font-weight:600">${esc(String(i.value))}</div>
    </div>
  `).join('');
}

// ── Historial (muestras cada 5 min guardadas 30 días) ─────────
let historyRange = '1d';
const HISTORY_SERIES = [
  { label: 'CPU', color: 'rgba(232, 160, 32, 1)' },
  { label: 'RAM', color: 'rgba(90, 200, 250, 1)' },
  { label: 'Disco', color: 'rgba(80, 200, 120, 1)' },
];

// drawHistory: líneas CPU/RAM/disco (0-100 %) sobre el eje de tiempo real.
function drawHistory(points) {
  const canvas = document.getElementById('history-chart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.clientWidth, h = canvas.clientHeight, dpr = window.devicePixelRatio || 1;
  canvas.width = w * dpr; canvas.height = h * dpr; ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(128,128,128,0.15)'; ctx.lineWidth = 1;
  for (const p of [25, 50, 75]) { const y = h - (p / 100) * h; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  if (points.length < 2) return;
  const t0 = points[0][0], span = (points[points.length - 1][0] - t0) || 1;
  HISTORY_SERIES.forEach((s, k) => {
    ctx.beginPath();
    let started = false;
    for (const p of points) {
      const v = p[k + 1];
      if (v == null) continue;
      const x = ((p[0] - t0) / span) * w, y = h - (v / 100) * (h - 4) - 2;
      started ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      started = true;
    }
    ctx.strokeStyle = s.color; ctx.lineWidth = 1.5; ctx.stroke();
  });
}

// loadMetricsHistory: pinta el historial, la previsión del disco y las peticiones por sitio.
async function loadMetricsHistory(range) {
  historyRange = range;
  document.querySelectorAll('#history-ranges .btn').forEach((b) => b.classList.toggle('btn-primary', b.dataset.range === range));
  const d = await req('GET', `/system/metrics?range=${range}`).catch(() => null);
  if (!d) return;
  const pts = d.points || [];
  drawHistory(pts);
  const avg = (k) => { const v = pts.map((p) => p[k]).filter((x) => x != null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : '—'; };
  const max = (k) => { const v = pts.map((p) => p[k]).filter((x) => x != null); return v.length ? Math.round(Math.max(...v)) : '—'; };
  document.getElementById('history-legend').innerHTML = pts.length
    ? HISTORY_SERIES.map((s, k) => `<span style="display:inline-flex;align-items:center;gap:5px;margin-right:14px"><span style="width:10px;height:3px;background:${s.color};display:inline-block"></span>${s.label}: media ${avg(k + 1)}% · máx ${max(k + 1)}%</span>`).join('')
    : 'Aún no hay datos: se guarda una muestra cada 5 minutos.';
  const f = d.forecast;
  document.getElementById('history-forecast').innerHTML = f
    ? `<i class="ti ti-trending-up"></i> El disco crece ${fmtBytes(f.perDay)}/día: se llenaría en unos <strong>${Math.round(f.daysToFull)} días</strong>.`
    : '<i class="ti ti-check"></i> El disco no va camino de llenarse.';
  document.getElementById('history-forecast').style.color = f && f.daysToFull < 7 ? 'var(--red)' : 'var(--text-muted)';
  const sites = d.sites || [];
  document.getElementById('history-sites').innerHTML = sites.length
    ? sites.slice(0, 10).map((s) => `<tr><td>${esc(s.domain)}</td><td style="text-align:right">${s.total.toLocaleString()}</td><td style="text-align:right;${s.errors ? 'color:var(--red)' : 'color:var(--text-muted)'}">${(s.errors || 0).toLocaleString()}</td></tr>`).join('')
    : '<tr><td colspan="3" style="text-align:center;color:var(--text-muted)">Sin peticiones registradas en este periodo.</td></tr>';
}

// ── Services ──────────────────────────────────────────────────
// loadServices: lista los servicios del sistema (nginx, mysql...) y su estado.
async function loadServices() {
  const data = await req('GET', '/system/services');
  if (!data) return;
  const list = document.getElementById('services-list');
  const icons = { nginx: 'ti-layout', mysql: 'ti-database', postgresql: 'ti-elephant', redis: 'ti-bolt', ssh: 'ti-key' };
  list.innerHTML = data.map(s => `
    <div class="service-row">
      <div class="service-name">
        <i class="ti ${icons[s.name] || 'ti-server'}" style="color:var(--accent);font-size:16px"></i>
        ${esc(s.name.charAt(0).toUpperCase() + s.name.slice(1))}
      </div>
      <div style="display:flex;align-items:center;gap:8px">
        <span class="badge ${s.status === 'running' ? 'badge-green' : 'badge-red'}">${s.status === 'running' ? 'Activo' : 'Parado'}</span>
        <div class="service-actions">
          ${s.status === 'running'
            ? `<button class="btn btn-sm btn-danger" onclick="svcAction('${s.name}','stop',event)"><i class="ti ti-player-stop"></i></button>
               <button class="btn btn-sm" onclick="svcAction('${s.name}','restart',event)"><i class="ti ti-refresh"></i></button>`
            : `<button class="btn btn-sm btn-success" onclick="svcAction('${s.name}','start',event)"><i class="ti ti-player-play"></i></button>`}
        </div>
      </div>
    </div>
  `).join('');
}

// svcAction: arranca/para/reinicia un servicio y refresca la lista.
// Bloquea el botón durante la petición para evitar spam de systemctl (antes
// podías darle 5 veces a "restart" y disparabas 5 llamadas seguidas).
async function svcAction(name, action, evt) {
  const btn = evt?.currentTarget || event?.currentTarget || null;
  if (btn) { btn.disabled = true; btn.style.opacity = '0.5'; }
  try {
    toast(`${action} ${name}...`, 'info');
    const r = await req('POST', `/system/service/${name}/${action}`);
    if (r?.success) { toast(`${name} ${action} correcto`, 'success'); loadServices(); }
    else toast(r?.error || 'Error', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.style.opacity = ''; }
  }
}

// ── Processes ─────────────────────────────────────────────────
// loadProcesses: muestra los procesos que más CPU consumen.
async function loadProcesses() {
  const data = await req('GET', '/system/processes');
  if (!data) return;
  const tb = document.getElementById('procs-table');
  tb.innerHTML = data.slice(0,10).map(p => `
    <tr>
      <td style="color:var(--text-muted);font-family:var(--mono)">${p.pid}</td>
      <td style="font-weight:500">${esc(p.name)}</td>
      <td><span style="color:${p.cpu > 50 ? 'var(--red)' : p.cpu > 20 ? 'var(--yellow)' : 'var(--green)'}">${p.cpu.toFixed(1)}%</span></td>
      <td>${p.mem.toFixed(1)}%</td>
    </tr>
  `).join('');
}

Object.assign(window, {
  connectStatsWS, disconnectStatsWS, drawSparkline, loadDashboard, loadProcesses, loadServices, svcAction,
  loadMetricsHistory,
});
