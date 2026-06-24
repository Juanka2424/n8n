// ---- Utilidades ------------------------------------------------------------
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const api = async (url, opts) => {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
    body: opts?.body ? JSON.stringify(opts.body) : undefined,
  });
  return res.json();
};
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.add('hidden'), 2600);
}
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const platTag = (p) => `<span class="tag ${p}">${({ instagram: 'Instagram', tiktok: 'TikTok', linkedin: 'LinkedIn' }[p] || p)}</span>`;
const demoBadge = (d) => (d ? '<span class="demo-badge">demo</span>' : '');

let STATE = {};

// ---- Navegación ------------------------------------------------------------
$$('.nav').forEach((b) =>
  b.addEventListener('click', () => {
    $$('.nav').forEach((n) => n.classList.remove('active'));
    $$('.view').forEach((v) => v.classList.remove('active'));
    b.classList.add('active');
    $('#view-' + b.dataset.view).classList.add('active');
    if (b.dataset.view === 'scripts') loadScripts();
    if (b.dataset.view === 'trends') loadTrends();
    if (b.dataset.view === 'metrics') loadMetrics();
    if (b.dataset.view === 'calendar') loadCalendar();
  }),
);

// ---- Estado inicial --------------------------------------------------------
async function loadState() {
  STATE = await api('/api/state');
  // sidebar status
  const c = STATE.connectors;
  $('#status').innerHTML = `
    <div><span class="dot ${c.ai ? 'on' : 'off'}"></span>IA Claude ${c.ai ? 'activa' : 'demo'}</div>
    <div><span class="dot ${c.instagram ? 'on' : 'off'}"></span>Instagram</div>
    <div><span class="dot ${c.tiktok ? 'on' : 'off'}"></span>TikTok</div>
    <div><span class="dot ${c.linkedin ? 'on' : 'off'}"></span>LinkedIn</div>`;
  // settings form
  const f = $('#settings-form');
  for (const k of ['brandName', 'niche', 'audience', 'tone', 'goals']) {
    if (f[k]) f[k].value = STATE.settings[k] || '';
  }
  // connectors panel
  $('#connectors-status').innerHTML = ['ai', 'instagram', 'tiktok', 'linkedin']
    .map((k) => `<div><span class="dot ${c[k] ? 'on' : 'off'}"></span>${({ ai: 'Claude (IA)', instagram: 'Instagram', tiktok: 'TikTok', linkedin: 'LinkedIn' }[k])}: <b>${c[k] ? 'conectado' : 'modo demo'}</b></div>`)
    .join('');
  renderBriefing(STATE.todayBriefing);
}

// ---- Briefing --------------------------------------------------------------
function renderBriefing(b) {
  $('#briefing-date').textContent = new Date().toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
  if (!b) {
    $('#briefing-empty').classList.remove('hidden');
    $('#briefing-summary').classList.add('hidden');
    $('#topics').innerHTML = '';
    return;
  }
  $('#briefing-empty').classList.add('hidden');
  $('#briefing-summary').classList.remove('hidden');
  $('#briefing-summary').innerHTML = `${demoBadge(b.demo)} ${esc(b.summary)}`;
  $('#topics').innerHTML = b.topics
    .map(
      (t) => `<div class="card">
        <h3>${esc(t.title)}</h3>
        <div class="tags">${(t.platforms || []).map(platTag).join('')}<span class="tag">${esc(t.format || '')}</span></div>
        <div class="why">${esc(t.why)}</div>
        ${t.hook ? `<div class="hook">"${esc(t.hook)}"</div>` : ''}
        <div class="row">
          <button class="btn primary small" onclick='genScript(${JSON.stringify(JSON.stringify(t))})'>Generar guion ✍️</button>
          <button class="btn small" onclick='addToCal(${JSON.stringify(JSON.stringify(t))})'>+ Calendario</button>
        </div>
      </div>`,
    )
    .join('');
}

$('#btn-generate-briefing').addEventListener('click', async (e) => {
  const btn = e.target;
  btn.disabled = true;
  btn.textContent = 'Generando…';
  const r = await api('/api/briefing/generate', { method: 'POST' });
  btn.disabled = false;
  btn.textContent = 'Generar briefing de hoy';
  if (r.ok) {
    renderBriefing(r.briefing);
    toast('Briefing del día listo 🎉');
  } else toast('Error: ' + r.error);
});

// ---- Generar guion ---------------------------------------------------------
window.genScript = async function (topicJson) {
  const topic = JSON.parse(topicJson);
  openModal(`<h2>✍️ Generando guion…</h2><p class="muted">Elige plataforma:</p>
    <div class="row" style="gap:8px;margin-top:10px">
      ${['instagram', 'tiktok', 'linkedin'].map((p) => `<button class="btn" onclick="doGenScript(${JSON.stringify(JSON.stringify(topic))},'${p}')">${p}</button>`).join('')}
    </div>`);
};

window.doGenScript = async function (topicJson, platform) {
  const topic = JSON.parse(topicJson);
  $('#modal-body').innerHTML = `<h2>✍️ Escribiendo guion para ${platform}…</h2><p class="muted">La IA está trabajando.</p>`;
  const r = await api('/api/script/generate', { method: 'POST', body: { topic, platform } });
  if (r.ok) showScript(r.script);
  else $('#modal-body').innerHTML = `<p>Error: ${esc(r.error)}</p>`;
};

function showScript(s) {
  const c = s.content;
  openModal(`
    <h2>${esc(s.topicTitle)} ${demoBadge(s.demo)}</h2>
    <div class="tags">${platTag(s.platform)}<span class="tag">${esc(c.duration || '')}</span></div>
    <div class="kv"><b>Hook (primeros 3s)</b><div class="hook">"${esc(c.hook)}"</div></div>
    <div class="kv"><b>Guion</b>${(c.script || []).map((b) => `<div class="beat"><div class="t">${esc(b.time)}</div><div><div>${esc(b.say)}</div>${b.show ? `<div class="show">🎥 ${esc(b.show)}</div>` : ''}</div></div>`).join('')}</div>
    <div class="kv"><b>Caption</b><div>${esc(c.caption)}</div></div>
    <div class="kv"><b>Hashtags</b><div class="tags">${(c.hashtags || []).map((h) => `<span class="tag">${esc(h)}</span>`).join('')}</div></div>
    <div class="kv"><b>CTA</b><div>${esc(c.cta)}</div></div>
    ${c.broll?.length ? `<div class="kv"><b>Ideas de B-roll</b><ul>${c.broll.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
    ${c.tips?.length ? `<div class="kv"><b>Consejos</b><ul>${c.tips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
  `);
}

// ---- Lista de guiones ------------------------------------------------------
async function loadScripts() {
  const { scripts } = await api('/api/scripts');
  $('#scripts-empty').classList.toggle('hidden', scripts.length > 0);
  $('#scripts-list').innerHTML = scripts
    .map(
      (s) => `<div class="card">
        <h3>${esc(s.topicTitle)}</h3>
        <div class="tags">${platTag(s.platform)} ${demoBadge(s.demo)}</div>
        <div class="why">${esc(s.content.hook || '')}</div>
        <div class="row">
          <button class="btn small primary" onclick='viewScript("${s.id}")'>Ver guion</button>
          <button class="btn small ghost" onclick='delScript("${s.id}")'>Borrar</button>
        </div>
      </div>`,
    )
    .join('');
  window._scripts = scripts;
}
window.viewScript = (id) => showScript(window._scripts.find((s) => s.id === id));
window.delScript = async (id) => {
  await api('/api/scripts/' + id, { method: 'DELETE' });
  loadScripts();
};

// ---- Tendencias ------------------------------------------------------------
async function loadTrends() {
  $('#trends-list').innerHTML = '<p class="muted">Cargando tendencias…</p>';
  const { trends } = await api('/api/trends');
  $('#trends-list').innerHTML = (trends || [])
    .map(
      (t) => `<div class="card">
        <div class="tags">${platTag(t.platform)}</div>
        <h3>${esc(t.title)}</h3>
        <div class="why"><b>Por qué funciona:</b> ${esc(t.why)}</div>
        ${t.howToAdapt?.length ? `<div class="kv"><b>Cómo adaptarlo</b><ul>${t.howToAdapt.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        ${t.example ? `<div class="hook">💡 ${esc(t.example)}</div>` : ''}
      </div>`,
    )
    .join('');
}
$('#btn-refresh-trends').addEventListener('click', loadTrends);

// ---- Métricas --------------------------------------------------------------
async function loadMetrics() {
  $('#top-posts').innerHTML = '<p class="muted">Cargando…</p>';
  const m = await api('/api/metrics');
  $('#top-posts').innerHTML = (m.topPosts || [])
    .map(
      (p) => `<div class="card">
        <div class="tags">${platTag(p.platform)}</div>
        <h3>${esc(p.caption || '(sin texto)')}</h3>
        <div class="why">
          ${p.likes != null ? `❤️ ${p.likes.toLocaleString('es')} ` : ''}
          ${p.comments != null ? `💬 ${p.comments.toLocaleString('es')} ` : ''}
          ${p.saves != null ? `🔖 ${p.saves.toLocaleString('es')} ` : ''}
          ${p.views != null ? `▶️ ${p.views.toLocaleString('es')} ` : ''}
          ${p.shares != null ? `🔁 ${p.shares.toLocaleString('es')} ` : ''}
        </div>
      </div>`,
    )
    .join('');
}
$('#btn-refresh-metrics').addEventListener('click', loadMetrics);

// ---- Retención (imagen) ----------------------------------------------------
$('#btn-analyze-retention').addEventListener('click', async () => {
  const file = $('#retention-file').files[0];
  const note = $('#retention-note').value;
  const out = $('#retention-result');
  out.innerHTML = '<p class="muted">Analizando…</p>';
  let imageBase64 = null,
    mediaType = null;
  if (file) {
    imageBase64 = await new Promise((res) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.readAsDataURL(file);
    });
    mediaType = file.type;
  }
  const r = await api('/api/retention/analyze', { method: 'POST', body: { imageBase64, mediaType, note } });
  if (!r.ok) return (out.innerHTML = `<p>Error: ${esc(r.error)}</p>`);
  const a = r.entry.analysis;
  out.innerHTML = `<div class="panel" style="margin-top:16px">
    ${demoBadge(a.demo)}
    <div class="kv"><b>📈 Pico de retención</b>${esc(a.peak)}</div>
    <div class="kv"><b>📉 Mayor caída</b>${esc(a.drop)}</div>
    <div class="kv"><b>Conclusiones</b><ul>${(a.insights || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
    ${a.whatWorked ? `<div class="kv"><b>Qué replicar</b>${esc(a.whatWorked)}</div>` : ''}
    <div class="kv"><b>Próximas ideas</b><ul>${(a.nextIdeas || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
  </div>`;
});

// ---- Calendario ------------------------------------------------------------
async function loadCalendar() {
  const { items } = await api('/api/calendar');
  const statuses = ['idea', 'guion', 'grabado', 'publicado'];
  $('#calendar-list').innerHTML =
    items
      .map(
        (i) => `<div class="cal-item">
        <span class="grow"><b>${esc(i.title)}</b> ${platTag(i.platform || 'instagram')} ${i.date ? `<span class="muted">${esc(i.date)}</span>` : ''}</span>
        <select onchange='setCalStatus("${i.id}", this.value)'>
          ${statuses.map((s) => `<option value="${s}" ${i.status === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
        <button class="btn small ghost" onclick='delCal("${i.id}")'>✕</button>
      </div>`,
      )
      .join('') || '<div class="empty">Sin elementos. Añade ideas o mándalas desde el Briefing.</div>';
}
$('#btn-add-cal').addEventListener('click', async () => {
  const title = $('#cal-title').value.trim();
  if (!title) return;
  await api('/api/calendar', { method: 'POST', body: { title, platform: $('#cal-platform').value, date: $('#cal-date').value } });
  $('#cal-title').value = '';
  loadCalendar();
});
window.setCalStatus = (id, status) => api('/api/calendar/' + id, { method: 'PATCH', body: { status } });
window.delCal = async (id) => {
  await api('/api/calendar/' + id, { method: 'DELETE' });
  loadCalendar();
};
window.addToCal = async (topicJson) => {
  const t = JSON.parse(topicJson);
  await api('/api/calendar', { method: 'POST', body: { title: t.title, platform: (t.platforms || ['instagram'])[0], status: 'idea' } });
  toast('Añadido al calendario 🗓️');
};

// ---- Ajustes ---------------------------------------------------------------
$('#settings-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target));
  await api('/api/settings', { method: 'POST', body });
  $('#settings-saved').classList.remove('hidden');
  setTimeout(() => $('#settings-saved').classList.add('hidden'), 2000);
  toast('Ajustes guardados');
});

// ---- Modal -----------------------------------------------------------------
function openModal(html) {
  $('#modal-body').innerHTML = html;
  $('#modal').classList.remove('hidden');
}
$('#modal-close').addEventListener('click', () => $('#modal').classList.add('hidden'));
$('#modal').addEventListener('click', (e) => {
  if (e.target.id === 'modal') $('#modal').classList.add('hidden');
});

// ---- Init ------------------------------------------------------------------
loadState();
