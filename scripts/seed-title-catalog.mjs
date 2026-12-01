import { readFile } from 'node:fs/promises';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const catalog = JSON.parse(await readFile(new URL('../data/title-catalog.json', import.meta.url), 'utf8'));
if (!Array.isArray(catalog) || catalog.length > 100 || catalog.some(item =>
  !item.id || !item.title || !['Anime', 'Manga', 'Book'].includes(item.type) ||
  !Array.isArray(item.vibe) || item.vibe.length !== 5 ||
  item.vibe.some(value => !Number.isInteger(value) || value < 0 || value > 100) ||
  !/^https:\/\//.test(item.imageUrl) || !/^https:\/\//.test(item.externalUrl))) {
  throw new Error('Catalog validation failed. Expected at most 100 valid title records with HTTPS images and five 0–100 vibe scores.');
}

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  throw new Error('Set GOOGLE_APPLICATION_CREDENTIALS to a trusted service-account JSON file path. Do not put that key in the repository.');
}

const projectId = process.env.GOOGLE_CLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'otaku-world-1e201';
if (projectId !== 'otaku-world-1e201' && process.env.ALLOW_OTHER_FIREBASE_PROJECT !== '1') {
  throw new Error(`Refusing to seed unexpected Firebase project "${projectId}". Set ALLOW_OTHER_FIREBASE_PROJECT=1 to override intentionally.`);
}
const app = initializeApp({ credential: applicationDefault(), ...(projectId ? { projectId } : {}) });
const db = getFirestore(app);
const batch = db.batch();
for (const { id, ...fields } of catalog) {
  batch.set(db.collection('titles').doc(id), fields, { merge: true });
}
await batch.commit();
console.log(`Upserted ${catalog.length} recommendation titles into ${app.options.projectId}/titles.`);
await app.delete();
