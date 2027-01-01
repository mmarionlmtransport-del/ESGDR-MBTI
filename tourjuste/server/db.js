import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

// Une migration par entrée, jouée une seule fois, dans l'ordre. Ne jamais modifier une entrée déjà livrée.
const MIGRATIONS = [`
CREATE TABLE organisations (
  id TEXT PRIMARY KEY, nom TEXT NOT NULL, cree_le INTEGER NOT NULL, essai_fin INTEGER NOT NULL,
  abonnement TEXT, stripe_client TEXT UNIQUE, stripe_abonnement TEXT, periode_fin INTEGER
) STRICT;
CREATE TABLE utilisateurs (
  id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE, nom TEXT NOT NULL, mdp TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('proprietaire','membre','lecteur')), cgv_le INTEGER NOT NULL, cree_le INTEGER NOT NULL
) STRICT;
CREATE INDEX i_utilisateurs_org ON utilisateurs(org);
CREATE TABLE sessions (
  hash TEXT PRIMARY KEY, utilisateur TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE, expire INTEGER NOT NULL
) STRICT;
CREATE INDEX i_sessions_utilisateur ON sessions(utilisateur);
CREATE TABLE reinitialisations (
  hash TEXT PRIMARY KEY, utilisateur TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE, expire INTEGER NOT NULL
) STRICT;
CREATE TABLE invitations (
  id TEXT PRIMARY KEY, hash TEXT NOT NULL UNIQUE, org TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  email TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('membre','lecteur')), expire INTEGER NOT NULL
) STRICT;
CREATE TABLE dossiers (
  id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  donnees TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, cree_le INTEGER NOT NULL, maj_le INTEGER NOT NULL,
  maj_par TEXT REFERENCES utilisateurs(id) ON DELETE SET NULL, supprime_le INTEGER
) STRICT;
CREATE INDEX i_dossiers_org ON dossiers(org, supprime_le, maj_le);
`];

export function ouvrir(chemin) {
  if (chemin !== ':memory:') mkdirSync(dirname(chemin), { recursive: true });
  const db = new DatabaseSync(chemin);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA synchronous=NORMAL;');
  const cache = new Map();
  const q = sql => { let s = cache.get(sql); if (!s) cache.set(sql, s = db.prepare(sql)); return s; };
  const o = {
    un: (sql, ...p) => q(sql).get(...p), tous: (sql, ...p) => q(sql).all(...p), faire: (sql, ...p) => Number(q(sql).run(...p).changes),
    transaction(f) { db.exec('BEGIN IMMEDIATE'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } },
    exec: s => db.exec(s), fermer: () => db.close(),
  };
  const v = o.un('PRAGMA user_version').user_version;
  for (let i = v; i < MIGRATIONS.length; i++) o.transaction(() => { db.exec(MIGRATIONS[i]); db.exec(`PRAGMA user_version=${i + 1}`); });
  return o;
}

const JOUR = 864e5;
export function purger(db, le = Date.now()) {
  for (const t of ['sessions', 'reinitialisations', 'invitations']) db.faire(`DELETE FROM ${t} WHERE expire < ?`, le);
  db.faire('DELETE FROM dossiers WHERE supprime_le < ?', le - 30 * JOUR);
}
