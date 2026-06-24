// Almacén de datos local en JSON. Cero dependencias nativas:
// funciona en cualquier máquina con solo Node. Perfecto para una
// herramienta personal de un único usuario.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, '..', 'data');
const DB_PATH = join(DATA_DIR, 'store.json');

const DEFAULTS = {
  settings: {
    brandName: 'Mi marca personal',
    niche: 'desarrollo personal y productividad',
    audience: 'jóvenes profesionales de 25-35 años',
    tone: 'cercano, directo y con energía',
    goals: 'crecer en seguidores y generar autoridad en mi nicho',
    language: 'es',
    platforms: ['instagram', 'tiktok', 'linkedin'],
  },
  briefings: [], // { id, date, summary, topics:[], createdAt }
  scripts: [],   // { id, topicTitle, platform, content:{}, createdAt }
  trends: [],    // { id, platform, title, why, howToAdapt:[], source, fetchedAt }
  metrics: null, // { account:{}, topPosts:[], bestTimes:[], updatedAt }
  retention: [], // { id, label, analysis:{}, createdAt }
  calendar: [],  // { id, title, platform, status, date, scriptId }
};

let cache = null;

function ensureDir() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
}

export function load() {
  ensureDir();
  if (!existsSync(DB_PATH)) {
    cache = structuredClone(DEFAULTS);
    save();
    return cache;
  }
  try {
    const raw = JSON.parse(readFileSync(DB_PATH, 'utf8'));
    cache = { ...structuredClone(DEFAULTS), ...raw };
  } catch {
    cache = structuredClone(DEFAULTS);
  }
  return cache;
}

export function db() {
  return cache ?? load();
}

export function save() {
  ensureDir();
  writeFileSync(DB_PATH, JSON.stringify(cache, null, 2));
  return cache;
}

export function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${process.hrtime.bigint().toString(36)}`;
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}
