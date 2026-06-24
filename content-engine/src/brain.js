// El "cerebro": genera briefings, guiones y análisis.
// Usa Claude (Anthropic) si hay ANTHROPIC_API_KEY; si no, devuelve
// contenido de demostración útil para que veas la app funcionando.
import Anthropic from '@anthropic-ai/sdk';

const KEY = process.env.ANTHROPIC_API_KEY;
const MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5-20251001';
const client = KEY ? new Anthropic({ apiKey: KEY }) : null;

export function aiEnabled() {
  return Boolean(client);
}

async function ask(system, userText, { image } = {}) {
  if (!client) return null;
  const content = [];
  if (image) {
    content.push({
      type: 'image',
      source: { type: 'base64', media_type: image.mediaType, data: image.data },
    });
  }
  content.push({ type: 'text', text: userText });
  const msg = await client.messages.create({
    model: MODEL,
    max_tokens: 2500,
    system,
    messages: [{ role: 'user', content }],
  });
  const text = msg.content.map((b) => (b.type === 'text' ? b.text : '')).join('\n').trim();
  return parseJson(text);
}

function parseJson(text) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {}
  const m = text.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
  if (m) {
    try {
      return JSON.parse(m[0]);
    } catch {}
  }
  return null;
}

function brandBlock(s) {
  return `MARCA: ${s.brandName}
NICHO: ${s.niche}
AUDIENCIA: ${s.audience}
TONO: ${s.tone}
OBJETIVO: ${s.goals}
IDIOMA DE SALIDA: ${s.language === 'es' ? 'español' : s.language}`;
}

// ---------------------------------------------------------------------------
// 1) BRIEFING DIARIO: 3-5 temas a medida según tendencias + métricas.
// ---------------------------------------------------------------------------
export async function generateBriefing({ settings, trends, recentPosts }) {
  const system =
    'Eres un estratega de contenido de élite para creadores en Instagram, TikTok y LinkedIn. ' +
    'Tu trabajo es decidir QUÉ debe grabar hoy el creador para crecer. ' +
    'Respondes SIEMPRE y SOLO con JSON válido, sin texto adicional.';

  const user = `${brandBlock(settings)}

TENDENCIAS DETECTADAS HOY:
${trends.map((t) => `- [${t.platform}] ${t.title} (${t.source || ''})`).join('\n')}

QUÉ HA FUNCIONADO MEJOR EN SUS CUENTAS RECIENTEMENTE:
${recentPosts.slice(0, 8).map((p) => `- [${p.platform}] "${p.caption}" — interacciones altas`).join('\n')}

Genera el BRIEFING DE HOY con 4 temas potentes y específicos (no genéricos), alineados con lo que
ya le funciona y con las tendencias actuales. Devuelve EXACTAMENTE este JSON:
{
  "summary": "2-3 frases con la lectura del día y por dónde tirar",
  "topics": [
    {
      "title": "título del tema, concreto y con gancho",
      "angle": "el ángulo o enfoque exacto",
      "why": "por qué hoy y por qué a esta audiencia (basado en datos/tendencia)",
      "platforms": ["instagram","tiktok"],
      "format": "Reel | Carrusel | TikTok | Post LinkedIn",
      "hook": "una primera frase/gancho lista para usar"
    }
  ]
}`;

  const out = await ask(system, user);
  return out?.topics ? out : demoBriefing(settings, trends);
}

// ---------------------------------------------------------------------------
// 2) GUION COMPLETO listo para grabar, por plataforma.
// ---------------------------------------------------------------------------
export async function generateScript({ settings, topic, platform }) {
  const system =
    'Eres guionista experto de vídeo corto y copywriter. Escribes guiones que retienen y convierten. ' +
    'Respondes SIEMPRE y SOLO con JSON válido.';

  const user = `${brandBlock(settings)}

TEMA: ${topic.title}
ÁNGULO: ${topic.angle || ''}
PLATAFORMA OBJETIVO: ${platform}

Escribe un guion COMPLETO y listo para grabar. Adáptalo al formato de ${platform}.
Devuelve EXACTAMENTE este JSON:
{
  "hook": "los primeros 3 segundos, frase exacta para captar atención",
  "script": [
    { "time": "0-3s", "say": "qué decir", "show": "qué mostrar / b-roll" }
  ],
  "duration": "duración recomendada (p.ej. 30-40s)",
  "caption": "texto del pie de publicación con su gancho",
  "hashtags": ["#ejemplo"],
  "cta": "llamada a la acción final",
  "broll": ["ideas concretas de plano/recurso visual"],
  "tips": ["1-3 consejos de grabación o edición"]
}`;

  const out = await ask(system, user);
  return out?.script ? out : demoScript(topic, platform);
}

// ---------------------------------------------------------------------------
// 3) ANÁLISIS DE RETENCIÓN a partir de una captura del gráfico.
// ---------------------------------------------------------------------------
export async function analyzeRetention({ settings, image, note }) {
  const system =
    'Eres analista de contenido de vídeo. Te dan la captura del GRÁFICO DE RETENCIÓN de un vídeo ' +
    '(eje X = tiempo, eje Y = % de audiencia). Interpretas dónde retiene y dónde cae, y por qué. ' +
    'Respondes SIEMPRE y SOLO con JSON válido.';

  const user = `${brandBlock(settings)}
NOTA DEL CREADOR SOBRE EL VÍDEO: ${note || '(sin nota)'}

Analiza el gráfico de retención de la imagen. Devuelve EXACTAMENTE este JSON:
{
  "peak": "momento de mayor retención y qué pasaba probablemente ahí",
  "drop": "momento de mayor caída y posible causa",
  "insights": ["2-4 conclusiones accionables"],
  "whatWorked": "qué replicar en los próximos vídeos",
  "nextIdeas": ["2-3 ideas de vídeo basadas en lo que retuvo"]
}`;

  if (image && client) {
    const out = await ask(system, user, { image });
    if (out?.insights) return out;
  }
  return demoRetention();
}

// ---------------------------------------------------------------------------
// 4) EXPLICAR UNA TENDENCIA y cómo adaptarla al nicho.
// ---------------------------------------------------------------------------
export async function explainTrend({ settings, seed }) {
  const system =
    'Eres analista de tendencias de redes. Explicas por qué algo funciona y cómo adaptarlo. ' +
    'Respondes SIEMPRE y SOLO con JSON válido.';
  const user = `${brandBlock(settings)}
TENDENCIA: [${seed.platform}] ${seed.title} (${seed.source || ''})
Devuelve EXACTAMENTE este JSON:
{
  "why": "por qué funciona esta tendencia ahora",
  "howToAdapt": ["2-3 formas concretas de adaptarla a este nicho"],
  "example": "un ejemplo de idea concreta para esta marca"
}`;
  const out = await ask(system, user);
  return out?.howToAdapt ? out : demoTrend(seed, settings);
}

// ===========================================================================
//  Fallbacks de demostración (sin clave de IA) — útiles, no aleatorios.
// ===========================================================================
function demoBriefing(s, trends) {
  return {
    demo: true,
    summary: `Hoy conviene apoyarse en formatos de lista rápida y "error común", que están retiniendo bien en ${s.niche}. Prioriza un Reel/TikTok con gancho fuerte en los primeros 3s.`,
    topics: [
      {
        title: `3 errores que frenan tu progreso en ${s.niche}`,
        angle: 'Lista rápida con un giro inesperado en el punto 3',
        why: 'Los formatos "3 cosas" y "errores" tienen alto guardado y compartido esta semana.',
        platforms: ['instagram', 'tiktok'],
        format: 'Reel',
        hook: 'El error nº3 lo cometes tú ahora mismo y ni lo sabes.',
      },
      {
        title: 'Lo que nadie te cuenta al empezar',
        angle: 'Storytelling personal + lección práctica',
        why: 'Las historias personales conectan y funcionan especialmente en LinkedIn.',
        platforms: ['linkedin', 'instagram'],
        format: 'Post LinkedIn',
        hook: 'Perdí 6 meses por no saber esto. Tú no tienes por qué.',
      },
      {
        title: 'Mi sistema en 5 pasos (carrusel)',
        angle: 'Carrusel educativo con portada de alto contraste',
        why: 'Los carruseles educativos maximizan guardados y alcance.',
        platforms: ['instagram'],
        format: 'Carrusel',
        hook: 'Guárdate esto antes de que desaparezca de tu feed.',
      },
      {
        title: 'POV: por fin eres constante',
        angle: 'Formato POV aspiracional con música en tendencia',
        why: 'El formato POV sigue dominando el alcance en TikTok.',
        platforms: ['tiktok'],
        format: 'TikTok',
        hook: 'POV: llevas 30 días sin fallar y se nota.',
      },
    ],
  };
}

function demoScript(topic, platform) {
  return {
    demo: true,
    hook: topic.hook || 'Para en seco: esto cambia cómo ves el tema.',
    duration: platform === 'linkedin' ? 'texto de 120-200 palabras' : '30-40s',
    script: [
      { time: '0-3s', say: topic.hook || 'Gancho directo al problema', show: 'Plano cercano, mirando a cámara' },
      { time: '3-12s', say: 'Contexto del problema y por qué importa', show: 'Texto en pantalla con la idea clave' },
      { time: '12-28s', say: 'Los puntos / la solución paso a paso', show: 'B-roll ilustrando cada punto' },
      { time: '28-35s', say: 'Cierre con la idea memorable', show: 'Plano cercano de nuevo' },
    ],
    caption: `${topic.title}. Te lo cuento sin rodeos 👇`,
    hashtags: ['#contenido', '#crecimiento', '#tips'],
    cta: 'Sígueme para más y guárdalo para no perderlo.',
    broll: ['Plano de detalle relacionado', 'Texto animado con el punto clave', 'Transición rápida entre ideas'],
    tips: ['Graba el hook 3 veces y quédate con el más natural', 'Subtítulos siempre activados'],
  };
}

function demoRetention() {
  return {
    demo: true,
    peak: 'Pico de retención sobre el segundo 2-4: el gancho inicial funciona, la gente se queda tras la primera frase.',
    drop: 'Caída marcada hacia el segundo 8-10: probablemente hay una introducción demasiado larga antes de entrar en valor.',
    insights: [
      'Tu hook retiene: mantén el estilo de primera frase directa.',
      'Estás perdiendo gente por una intro larga; entra al valor antes del segundo 6.',
      'Acorta el vídeo: el último tramo apenas retiene.',
    ],
    whatWorked: 'Hooks directos al problema, sin presentación previa.',
    nextIdeas: ['Versión más corta del mismo tema (20s)', 'Vídeo solo con el punto que generó el pico'],
  };
}

function demoTrend(seed, s) {
  return {
    demo: true,
    why: `El formato "${seed.title}" reduce la fricción de ver y compartir, por eso retiene y se difunde en ${s.niche}.`,
    howToAdapt: [
      `Aplica el formato a un dolor concreto de tu audiencia (${s.audience}).`,
      'Mete el gancho en los primeros 2 segundos.',
      'Cierra con una frase memorable y un CTA suave.',
    ],
    example: `"3 cosas que harías distinto si empezaras hoy en ${s.niche}"`,
  };
}
