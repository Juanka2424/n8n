// LinkedIn — Marketing / Member API.
// Docs: https://learn.microsoft.com/linkedin/
// Sin token => datos demo realistas.
const TOKEN = process.env.LINKEDIN_ACCESS_TOKEN;
const AUTHOR = process.env.LINKEDIN_AUTHOR_URN;
const BASE = 'https://api.linkedin.com/v2';

export function isConfigured() {
  return Boolean(TOKEN && AUTHOR);
}

export async function getRecentPosts(limit = 12) {
  if (!isConfigured()) return demoPosts();
  // La API de LinkedIn para posts orgánicos requiere permisos específicos
  // (r_member_social). Estructura lista para cuando tengas el token.
  const url = `${BASE}/ugcPosts?q=authors&authors=List(${encodeURIComponent(AUTHOR)})&count=${limit}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${TOKEN}`, 'X-Restli-Protocol-Version': '2.0.0' },
  });
  if (!res.ok) throw new Error(`LinkedIn API ${res.status}: ${await res.text()}`);
  const json = await res.json();
  return (json.elements || []).map((p) => ({
    id: p.id,
    platform: 'linkedin',
    caption: p.specificContent?.['com.linkedin.ugc.ShareContent']?.shareCommentary?.text || '',
    date: p.created?.time ? new Date(p.created.time).toISOString() : null,
  }));
}

function demoPosts() {
  return [
    { id: 'li1', platform: 'linkedin', caption: 'Lo que aprendí tras 1 año creando contenido cada día', likes: 740, comments: 96, reposts: 41, impressions: 28000, date: '2026-06-20T07:30:00Z' },
    { id: 'li2', platform: 'linkedin', caption: '5 lecciones de productividad que ojalá supiera antes', likes: 520, comments: 58, reposts: 22, impressions: 19500, date: '2026-06-17T07:30:00Z' },
    { id: 'li3', platform: 'linkedin', caption: 'No necesitas más motivación. Necesitas esto:', likes: 1120, comments: 134, reposts: 88, impressions: 41000, date: '2026-06-13T07:30:00Z' },
  ];
}
