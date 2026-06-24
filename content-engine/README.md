# 🎬 Estudio de Contenido

Tu copiloto diario para crecer en **Instagram, TikTok y LinkedIn**. Cada mañana
(lun–vie) te prepara un **briefing** con los temas que deberías grabar — basado
en las tendencias de tu nicho y en lo que mejor te está funcionando — y te genera
los **guiones listos para grabar**. Todo en una sola app que corre en tu equipo.

> Hecho para presupuesto mínimo: la infraestructura es gratis (corre en local) y
> la IA usa **Claude Haiku**, que cuesta céntimos al día.

---

## 🚀 Puesta en marcha (2 minutos)

```bash
cd content-engine
npm install
cp .env.example .env      # opcional: la app arranca igual sin tocar nada
npm run seed              # opcional: carga datos de ejemplo
npm start
```

Abre **http://localhost:4310** 🎉

La app **funciona desde el primer segundo en "modo demo"** (datos realistas de
ejemplo). A medida que conectes tus claves en `.env`, cada parte pasa a usar tus
datos reales.

---

## 🔑 Conectar tus servicios (cuando quieras)

Edita `.env` y rellena lo que tengas. Reinicia la app tras cada cambio.

### 1. IA — Claude (lo primero y más importante)
- Crea una clave en <https://console.anthropic.com>.
- Pon `ANTHROPIC_API_KEY=...` en `.env`.
- Modelo por defecto: `claude-haiku-4-5-20251001` (barato). Para guiones más
  elaborados puedes cambiar a `claude-sonnet-4-6`.

Coste orientativo: un briefing + varios guiones al día con Haiku = **muy por
debajo de 1 €/mes** en uso personal normal.

### 2. Instagram (Graph API)
- Necesitas cuenta **Business o Creator** vinculada a una página de Facebook.
- Crea una app en <https://developers.facebook.com> y obtén un *access token*
  con permisos `instagram_basic`, `instagram_manage_insights`.
- Rellena `IG_ACCESS_TOKEN` y `IG_BUSINESS_ACCOUNT_ID`.

### 3. TikTok (Display API)
- Crea una app en <https://developers.tiktok.com>.
- Rellena `TIKTOK_ACCESS_TOKEN`.

### 4. LinkedIn
- App en <https://www.linkedin.com/developers/>, permisos de contenido.
- Rellena `LINKEDIN_ACCESS_TOKEN` y `LINKEDIN_AUTHOR_URN`.

> 💡 **Retención segundo a segundo**: ninguna API la expone bien. La app lo
> resuelve en *Mis métricas → Análisis de retención*: subes la captura del
> gráfico y Claude lo interpreta con visión. Igual de potente, coste casi cero.

---

## 🧠 Cómo funciona (el bucle diario)

```
Lun–Vie 7:00  ──►  junta tendencias del nicho + tus métricas recientes
                   │
                   ▼
            Claude arma el BRIEFING del día (4 temas a tu medida)
                   │
                   ▼
        Tú abres la app y ELIGES un tema  ──►  "Generar guion"
                   │
                   ▼
   Guion completo (hook, guion con tiempos, caption, hashtags, CTA, B-roll)
            adaptado a Reel / TikTok / LinkedIn  ──►  a grabar 🎥
```

La hora del briefing automático se configura con `BRIEFING_CRON` en `.env`
(`0 7 * * 1-5` = 7:00 de lunes a viernes). También puedes generarlo a mano con
el botón **"Generar briefing de hoy"**.

---

## 📂 Estructura

```
content-engine/
├── server.js              API + programador (cron) + servidor web
├── src/
│   ├── db.js              almacén local en JSON (sin dependencias nativas)
│   ├── brain.js           el "cerebro": Claude + plantillas de respaldo
│   └── connectors/        instagram · tiktok · linkedin · trends
├── public/                la interfaz (panel web)
└── data/store.json        tus datos (se crea solo)
```

## 🗺️ Siguientes mejoras (cuando subas de presupuesto)
- Scraping automático de competencia/tendencias con Apify (nivel "Moderado").
- Programación y publicación automática de los posts.
- Envío del briefing por email/Telegram cada mañana.
- Detección de mejores horas de publicación a partir de tus insights reales.
