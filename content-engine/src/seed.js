// Rellena la app con algo de contenido inicial para que no se vea vacía.
// Uso: npm run seed
import { db, save, uid, today } from './db.js';

const store = db();

if (!store.briefings.find((b) => b.date === today())) {
  store.briefings.unshift({
    id: uid('brief'),
    date: today(),
    demo: true,
    summary:
      'Día ideal para formatos de lista rápida y "error común". Prioriza un Reel/TikTok con gancho fuerte en los primeros 3 segundos y reaprovecha el tema en un carrusel.',
    topics: [
      {
        id: uid('topic'),
        title: '3 errores que frenan tu crecimiento',
        angle: 'Lista rápida con giro en el punto 3',
        why: 'Los formatos "3 cosas" y "errores" lideran guardados esta semana.',
        platforms: ['instagram', 'tiktok'],
        format: 'Reel',
        hook: 'El error nº3 lo cometes ahora mismo y ni lo sabes.',
      },
      {
        id: uid('topic'),
        title: 'Lo que nadie te cuenta al empezar',
        angle: 'Storytelling personal + lección',
        why: 'Las historias personales conectan y vuelan en LinkedIn.',
        platforms: ['linkedin'],
        format: 'Post LinkedIn',
        hook: 'Perdí 6 meses por no saber esto.',
      },
    ],
    createdAt: new Date().toISOString(),
  });
}

if (store.calendar.length === 0) {
  store.calendar.push(
    { id: uid('cal'), title: 'Reel: mi rutina de mañana', platform: 'instagram', status: 'idea', date: today() },
    { id: uid('cal'), title: 'TikTok: 3 apps que uso a diario', platform: 'tiktok', status: 'guion', date: today() },
  );
}

save();
console.log('✅ Datos de ejemplo cargados. Arranca con: npm start');
