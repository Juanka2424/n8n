// TikTok — Display API / Content Posting API.
// Docs: https://developers.tiktok.com/doc/
// Sin token => datos demo realistas.
const TOKEN = process.env.TIKTOK_ACCESS_TOKEN;
const BASE = 'https://open.tiktokapis.com/v2';

export function isConfigured() {
  return Boolean(TOKEN);
}

export async function getRecentVideos(limit = 12) {
  if (!isConfigured()) return demoVideos();
  const url = `${BASE}/video/list/?fields=id,title,like_count,comment_count,share_count,view_count,create_time`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ max_count: limit }),
  });
  if (!res.ok) throw new Error(`TikTok API ${res.status}: ${await res.text()}`);
  const json = await res.json();
  return (json.data?.videos || []).map((v) => ({
    id: v.id,
    platform: 'tiktok',
    caption: v.title || '',
    likes: v.like_count ?? 0,
    comments: v.comment_count ?? 0,
    shares: v.share_count ?? 0,
    views: v.view_count ?? 0,
    date: v.create_time ? new Date(v.create_time * 1000).toISOString() : null,
  }));
}

function demoVideos() {
  return [
    { id: 'tt1', platform: 'tiktok', caption: 'POV: empiezas a ser constante', likes: 18200, comments: 540, shares: 1200, views: 210000, date: '2026-06-21T09:00:00Z' },
    { id: 'tt2', platform: 'tiktok', caption: '3 apps que uso TODOS los días', likes: 9400, comments: 230, shares: 610, views: 98000, date: '2026-06-19T09:00:00Z' },
    { id: 'tt3', platform: 'tiktok', caption: 'Nadie te dice esto sobre la disciplina', likes: 25600, comments: 880, shares: 2100, views: 340000, date: '2026-06-15T09:00:00Z' },
    { id: 'tt4', platform: 'tiktok', caption: 'Mi setup para grabar contenido', likes: 6700, comments: 150, shares: 280, views: 72000, date: '2026-06-12T09:00:00Z' },
  ];
}
