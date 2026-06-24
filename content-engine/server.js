import 'dotenv/config';
import express from 'express';
import cron from 'node-cron';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { db, save, load, uid, today } from './src/db.js';
import * as brain from './src/brain.js';
import * as instagram from './src/connectors/instagram.js';
import * as tiktok from './src/connectors/tiktok.js';
import * as linkedin from './src/connectors/linkedin.js';
import * as trends from './src/connectors/trends.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 4310;

app.use(express.json({ limit: '12mb' }));
app.use(express.static(join(__dirname, 'public')));

load();

// --- Helpers ----------------------------------------------------------------
async function collectRecentPosts() {
  const results = await Promise.allSettled([
    instagram.getRecentMedia(),
    tiktok.getRecentVideos(),
    linkedin.getRecentPosts(),
  ]);
  return results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
}

function connectorStatus() {
  return {
    instagram: instagram.isConfigured(),
    tiktok: tiktok.isConfigured(),
    linkedin: linkedin.isConfigured(),
    ai: brain.aiEnabled(),
  };
}

// Genera y guarda el briefing del día (usado por el cron y el botón manual).
async function buildDailyBriefing() {
  const settings = db().settings;
  const seeds = await trends.getTrendSeeds();
  const recentPosts = await collectRecentPosts();
  const result = await brain.generateBriefing({ settings, trends: seeds, recentPosts });
  const briefing = {
    id: uid('brief'),
    date: today(),
    summary: result.summary,
    topics: (result.topics || []).map((t) => ({ id: uid('topic'), ...t })),
    demo: Boolean(result.demo),
    createdAt: new Date().toISOString(),
  };
  // Reemplaza el briefing de hoy si ya existía.
  const store = db();
  store.briefings = store.briefings.filter((b) => b.date !== briefing.date);
  store.briefings.unshift(briefing);
  store.briefings = store.briefings.slice(0, 30);
  save();
  return briefing;
}

// --- API: estado general ----------------------------------------------------
app.get('/api/state', (req, res) => {
  const store = db();
  res.json({
    settings: store.settings,
    connectors: connectorStatus(),
    todayBriefing: store.briefings.find((b) => b.date === today()) || null,
    counts: {
      scripts: store.scripts.length,
      briefings: store.briefings.length,
      calendar: store.calendar.length,
    },
  });
});

// --- API: ajustes -----------------------------------------------------------
app.post('/api/settings', (req, res) => {
  const store = db();
  store.settings = { ...store.settings, ...req.body };
  save();
  res.json({ ok: true, settings: store.settings });
});

// --- API: briefing ----------------------------------------------------------
app.get('/api/briefing/today', (req, res) => {
  const b = db().briefings.find((x) => x.date === today()) || null;
  res.json({ briefing: b });
});

app.get('/api/briefing/history', (req, res) => {
  res.json({ briefings: db().briefings });
});

app.post('/api/briefing/generate', async (req, res) => {
  try {
    const briefing = await buildDailyBriefing();
    res.json({ ok: true, briefing });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

// --- API: guiones -----------------------------------------------------------
app.post('/api/script/generate', async (req, res) => {
  try {
    const { topic, platform } = req.body;
    if (!topic?.title) return res.status(400).json({ error: 'Falta el tema' });
    const settings = db().settings;
    const content = await brain.generateScript({ settings, topic, platform: platform || 'instagram' });
    const script = {
      id: uid('script'),
      topicTitle: topic.title,
      platform: platform || 'instagram',
      content,
      demo: Boolean(content.demo),
      createdAt: new Date().toISOString(),
    };
    const store = db();
    store.scripts.unshift(script);
    store.scripts = store.scripts.slice(0, 200);
    save();
    res.json({ ok: true, script });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

app.get('/api/scripts', (req, res) => {
  res.json({ scripts: db().scripts });
});

app.delete('/api/scripts/:id', (req, res) => {
  const store = db();
  store.scripts = store.scripts.filter((s) => s.id !== req.params.id);
  save();
  res.json({ ok: true });
});

// --- API: tendencias --------------------------------------------------------
app.get('/api/trends', async (req, res) => {
  try {
    const settings = db().settings;
    const seeds = await trends.getTrendSeeds();
    const enriched = [];
    for (const seed of seeds) {
      const detail = await brain.explainTrend({ settings, seed });
      enriched.push({ id: uid('trend'), ...seed, ...detail });
    }
    const store = db();
    store.trends = enriched;
    save();
    res.json({ trends: enriched });
  } catch (err) {
    res.status(500).json({ error: String(err.message || err) });
  }
});

// --- API: métricas ----------------------------------------------------------
app.get('/api/metrics', async (req, res) => {
  try {
    const posts = await collectRecentPosts();
    // Ranking simple por interacción combinada.
    const scored = posts
      .map((p) => ({
        ...p,
        score: (p.likes || 0) + (p.comments || 0) * 3 + (p.saves || 0) * 5 + (p.shares || 0) * 4,
      }))
      .sort((a, b) => b.score - a.score);
    res.json({
      connectors: connectorStatus(),
      topPosts: scored.slice(0, 8),
      total: posts.length,
    });
  } catch (err) {
    res.status(500).json({ error: String(err.message || err) });
  }
});

// --- API: análisis de retención (imagen) ------------------------------------
app.post('/api/retention/analyze', async (req, res) => {
  try {
    const { imageBase64, mediaType, note } = req.body;
    const settings = db().settings;
    const image = imageBase64
      ? { data: imageBase64.replace(/^data:[^;]+;base64,/, ''), mediaType: mediaType || 'image/png' }
      : null;
    const analysis = await brain.analyzeRetention({ settings, image, note });
    const store = db();
    const entry = { id: uid('ret'), label: note || 'Vídeo', analysis, createdAt: new Date().toISOString() };
    store.retention.unshift(entry);
    store.retention = store.retention.slice(0, 50);
    save();
    res.json({ ok: true, entry });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err.message || err) });
  }
});

// --- API: calendario --------------------------------------------------------
app.get('/api/calendar', (req, res) => res.json({ items: db().calendar }));

app.post('/api/calendar', (req, res) => {
  const store = db();
  const item = { id: uid('cal'), status: 'idea', ...req.body };
  store.calendar.unshift(item);
  save();
  res.json({ ok: true, item });
});

app.patch('/api/calendar/:id', (req, res) => {
  const store = db();
  const item = store.calendar.find((c) => c.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'No existe' });
  Object.assign(item, req.body);
  save();
  res.json({ ok: true, item });
});

app.delete('/api/calendar/:id', (req, res) => {
  const store = db();
  store.calendar = store.calendar.filter((c) => c.id !== req.params.id);
  save();
  res.json({ ok: true });
});

// --- Programador automático: briefing lun-vie -------------------------------
const CRON = process.env.BRIEFING_CRON || '0 7 * * 1-5';
if (cron.validate(CRON)) {
  cron.schedule(
    CRON,
    () => {
      buildDailyBriefing()
        .then((b) => console.log(`[cron] Briefing de ${b.date} generado (${b.topics.length} temas).`))
        .catch((e) => console.error('[cron] Error generando briefing:', e.message));
    },
    { timezone: process.env.TIMEZONE || 'Europe/Madrid' },
  );
  console.log(`⏰ Briefing automático programado: "${CRON}" (${process.env.TIMEZONE || 'Europe/Madrid'})`);
}

app.listen(PORT, () => {
  const st = connectorStatus();
  console.log(`\n🎬 Estudio de Contenido en marcha → http://localhost:${PORT}`);
  console.log(`   IA (Claude): ${st.ai ? '✅ activa' : '⚠️  modo demo (sin ANTHROPIC_API_KEY)'}`);
  console.log(`   Instagram:   ${st.instagram ? '✅ conectado' : '⚠️  demo'}`);
  console.log(`   TikTok:      ${st.tiktok ? '✅ conectado' : '⚠️  demo'}`);
  console.log(`   LinkedIn:    ${st.linkedin ? '✅ conectado' : '⚠️  demo'}\n`);
});
