// Copie cohérente de la base, même pendant l'utilisation. Usage : npm run sauvegarde -- [dossier]
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const source = process.env.DB_PATH || new URL('../data/tourjuste.db', import.meta.url).pathname, dir = process.argv[2] || process.env.SAUVEGARDES || 'sauvegardes', garder = Number(process.env.SAUVEGARDES_GARDER || 30);
if (!existsSync(source)) { console.error(`Base introuvable : ${source}`); process.exit(1); }
mkdirSync(dir, { recursive: true });
const cible = join(dir, `tourjuste-${new Date().toISOString().replace(/[:.]/g, '-')}.db`), db = new DatabaseSync(source);
db.prepare('VACUUM INTO ?').run(cible); db.close();
const copie = new DatabaseSync(cible, { readOnly: true }), etat = copie.prepare('PRAGMA integrity_check').get().integrity_check; copie.close();
if (etat !== 'ok') { console.error('Sauvegarde illisible :', etat); process.exit(1); }
const l = readdirSync(dir).filter(f => /^tourjuste-.*\.db$/.test(f)).sort(); for (const f of l.slice(0, Math.max(0, l.length - garder))) rmSync(join(dir, f));
console.log(`Sauvegarde vérifiée : ${cible}`);
