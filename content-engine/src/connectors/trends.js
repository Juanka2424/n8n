// Tendencias del nicho.
//
// Con presupuesto mínimo usamos señales GRATIS/oficiales en lugar de
// scraping de pago: TikTok Creative Center, hashtags semilla que definas,
// y enlaces de posts virales que tú pegues para que la IA los diseccione.
// (El scraping automático de competencia requiere un servicio de pago tipo
//  Apify; queda como mejora futura del nivel "Moderado".)
import { db } from '../db.js';

export function isConfigured() {
  // Siempre disponible: combina semillas locales + (futuro) fuentes externas.
  return true;
}

// Devuelve "semillas" de tendencia a partir del nicho del usuario.
// La IA (brain.explainTrend) las convierte en ángulos accionables.
export async function getTrendSeeds() {
  const { niche } = db().settings;
  // Base editable; en una fase futura se enriquece con TikTok Creative Center.
  return [
    { platform: 'tiktok', title: `Formato "POV" aplicado a ${niche}`, source: 'patrón viral recurrente' },
    { platform: 'tiktok', title: 'Vídeos "3 cosas que..." (listas rápidas)', source: 'formato evergreen' },
    { platform: 'instagram', title: 'Carruseles educativos con gancho fuerte en la portada', source: 'alto guardado' },
    { platform: 'instagram', title: 'Reels de "error común vs. forma correcta"', source: 'alto alcance' },
    { platform: 'linkedin', title: 'Historias personales con una lección de negocio', source: 'alto engagement' },
  ];
}
