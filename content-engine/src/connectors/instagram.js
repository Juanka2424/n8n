// Instagram — Graph API (cuentas Business/Creator).
// Docs: https://developers.facebook.com/docs/instagram-api
// Sin token => devuelve datos demo realistas para que la app funcione ya.
const TOKEN = process.env.IG_ACCESS_TOKEN;
const ACCOUNT = process.env.IG_BUSINESS_ACCOUNT_ID;
const BASE = 'https://graph.facebook.com/v19.0';

export function isConfigured() {
  return Boolean(TOKEN && ACCOUNT);
}

export async function getRecentMedia(limit = 12) {
  if (!isConfigured()) return demoMedia();
  const fields = 'id,caption,media_type,permalink,timestamp,like_count,comments_count';
  const url = `${BASE}/${ACCOUNT}/media?fields=${fields}&limit=${limit}&access_token=${TOKEN}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Instagram API ${res.status}: ${await res.text()}`);
  const json = await res.json();
  return (json.data || []).map((m) => ({
    id: m.id,
    platform: 'instagram',
    caption: m.caption || '',
    type: m.media_type,
    url: m.permalink,
    likes: m.like_count ?? 0,
    comments: m.comments_count ?? 0,
    date: m.timestamp,
  }));
}

// Insights agregados de un media (alcance, guardados, reproducciones...)
export async function getMediaInsights(mediaId) {
  if (!isConfigured()) return null;
  const metrics = 'reach,saved,shares,total_interactions,plays';
  const url = `${BASE}/${mediaId}/insights?metric=${metrics}&access_token=${TOKEN}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const json = await res.json();
  const out = {};
  for (const row of json.data || []) out[row.name] = row.values?.[0]?.value ?? 0;
  return out;
}

function demoMedia() {
  return [
    { id: 'demo1', platform: 'instagram', type: 'REELS', caption: '3 hábitos que cambiaron mi productividad', likes: 1820, comments: 143, saves: 612, reach: 24500, date: '2026-06-20T08:00:00Z' },
    { id: 'demo2', platform: 'instagram', type: 'REELS', caption: 'El error que todos cometen al empezar', likes: 980, comments: 67, saves: 210, reach: 11200, date: '2026-06-18T08:00:00Z' },
    { id: 'demo3', platform: 'instagram', type: 'CAROUSEL_ALBUM', caption: 'Mi rutina de mañana en 5 pasos', likes: 1340, comments: 88, saves: 540, reach: 15800, date: '2026-06-16T08:00:00Z' },
    { id: 'demo4', platform: 'instagram', type: 'REELS', caption: 'Por qué dejé de usar la fuerza de voluntad', likes: 2210, comments: 198, saves: 880, reach: 31000, date: '2026-06-13T08:00:00Z' },
  ];
}
