import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { jeton, empreinte, nouvelId, hacher, verifier, limiteur, signatureStripe } from './securite.js';
import { stripe as clientStripe } from './stripe.js';
import { pages } from './pages.js';
import { valider, nouveauDossier } from '../public/js/modele.js';
import { resumer } from '../public/js/calcul.js';
import { MARQUE } from '../public/js/marque.js';

const HEURE = 36e5, JOUR = 24 * HEURE, SESSION = 30 * JOUR;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8' };
const ACTIFS = ['active', 'trialing', 'past_due'];

class Erreur extends Error { constructor(code, message, plus) { super(message); this.code = code; this.plus = plus; } }
const refuser = (code, message, plus) => { throw new Erreur(code, message, plus); };
const texte = (v, nom, max = 120) => { const s = typeof v === 'string' ? v.trim() : ''; if (!s) refuser(400, `${nom} : champ obligatoire.`); if (s.length > max) refuser(400, `${nom} : ${max} caractères maximum.`); return s; };
const courriel = v => { const s = texte(v, 'Adresse e-mail', 200).toLowerCase(); if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(s)) refuser(400, 'Cette adresse e-mail n\'est pas valide.'); return s; };
const motDePasse = v => { if (typeof v !== 'string' || v.length < 10) refuser(400, 'Le mot de passe doit faire au moins 10 caractères.'); if (v.length > 200) refuser(400, 'Le mot de passe est trop long.'); return v; };

export function creerApp({ config, db, courrier }) {
  const limite = limiteur(), stripe = config.stripe && clientStripe(config.stripe), vues = pages(config);
  const securise = config.url.startsWith('https://');
  const COOKIE = securise ? '__Host-session' : 'session';

  const acces = o => o.essai_fin > Date.now() || ACTIFS.includes(o.abonnement);
  const poserCookie = (res, v, age) => res.setHeader('set-cookie', `${COOKIE}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${securise ? '; Secure' : ''}`);
  const ouvrirSession = (res, id) => { const j = jeton(); db.faire('INSERT INTO sessions VALUES (?,?,?)', empreinte(j), id, Date.now() + SESSION); poserCookie(res, j, SESSION / 1000); };
  const lireCookie = req => (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
  const quiEst = req => {
    const c = lireCookie(req); if (!c) return null;
    const u = db.un('SELECT u.id, u.org, u.email, u.nom, u.role, u.mdp, s.hash AS session FROM sessions s JOIN utilisateurs u ON u.id=s.utilisateur WHERE s.hash=? AND s.expire>?', empreinte(c), Date.now());
    return u && { ...u, orga: db.un('SELECT * FROM organisations WHERE id=?', u.org) };
  };
  const ip = req => (config.proxy && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress;
  const freiner = (req, nom, max, ms, cle = '') => { if (!limite(`${nom}|${cle || ip(req)}`, max, ms)) refuser(429, 'Trop de tentatives. Réessayez dans quelques minutes.'); };
  const poster = async (...a) => { try { return await courrier.envoyer(...a); } catch (e) { console.error('Envoi de courriel impossible :', e.message); return false; } };

  const lireDossier = (u, id) => db.un('SELECT * FROM dossiers WHERE id=? AND org=? AND supprime_le IS NULL', id, u.org) || refuser(404, 'Ce dossier n\'existe pas ou a été supprimé.');
  const rendre = l => ({ id: l.id, version: l.version, maj: l.maj_le, donnees: JSON.parse(l.donnees) });
  const nettoyer = d => { try { return valider(d); } catch (e) { refuser(400, e.message); } };
  const ajouterDossier = (u, d) => {
    if (db.un('SELECT count(*) n FROM dossiers WHERE org=? AND supprime_le IS NULL', u.org).n >= 2000) refuser(400, 'Limite de 2 000 dossiers atteinte.');
    const id = nouvelId(), n = Date.now();
    db.faire('INSERT INTO dossiers (id,org,donnees,cree_le,maj_le,maj_par) VALUES (?,?,?,?,?,?)', id, u.org, JSON.stringify(d), n, n, u.id);
    return rendre(lireDossier(u, id));
  };
  const infoSession = u => ({
    utilisateur: { id: u.id, nom: u.nom, email: u.email, role: u.role }, entreprise: u.orga.nom,
    abonnement: { ouvert: acces(u.orga), statut: u.orga.abonnement, essaiFin: u.orga.essai_fin, periodeFin: u.orga.periode_fin, gerable: !!u.orga.stripe_client, paiement: !!stripe, tarif: config.tarif, contact: config.editeur.email || null },
  });
  const invitation = j => db.un('SELECT i.*, o.nom AS entreprise FROM invitations i JOIN organisations o ON o.id=i.org WHERE i.hash=? AND i.expire>?', empreinte(texte(j, 'Lien', 100)), Date.now()) || refuser(404, 'Cette invitation a expiré ou a déjà servi. Demandez-en une nouvelle.');

  // [méthode, chemin, droit, traitement]. droit : public | lecture | ecriture (abonnement ouvert, pas lecteur) | compte | proprietaire
  const routes = [
    ['POST', '/api/inscription', 'public', async ({ req, res, b }) => {
      freiner(req, 'inscription', 10, HEURE);
      const ent = texte(b.entreprise, 'Entreprise'), nom = texte(b.nom, 'Nom'), email = courriel(b.email), mdp = motDePasse(b.motdepasse);
      if (b.cgv !== true) refuser(400, 'Acceptez les conditions générales pour créer le compte.');
      const h = await hacher(mdp), n = Date.now(), org = nouvelId(), id = nouvelId();
      db.transaction(() => {
        if (db.un('SELECT 1 x FROM utilisateurs WHERE email=?', email)) refuser(409, 'Un compte existe déjà avec cette adresse. Connectez-vous.');
        db.faire('INSERT INTO organisations (id,nom,cree_le,essai_fin) VALUES (?,?,?,?)', org, ent, n, n + config.essaiJours * JOUR);
        db.faire('INSERT INTO utilisateurs VALUES (?,?,?,?,?,?,?,?)', id, org, email, nom, h, 'proprietaire', n, n);
      });
      ouvrirSession(res, id); return { ok: true };
    }],
    ['POST', '/api/connexion', 'public', async ({ req, res, b }) => {
      const email = courriel(b.email);
      freiner(req, 'connexion', 30, 15 * 6e4); freiner(req, 'connexion-compte', 10, 15 * 6e4, email);
      const u = db.un('SELECT id, mdp FROM utilisateurs WHERE email=?', email);
      if (!await verifier(String(b.motdepasse ?? '').slice(0, 200), u?.mdp)) refuser(401, 'Adresse e-mail ou mot de passe incorrect.');
      ouvrirSession(res, u.id); return { ok: true };
    }],
    ['POST', '/api/deconnexion', 'public', ({ req, res }) => { const c = lireCookie(req); if (c) db.faire('DELETE FROM sessions WHERE hash=?', empreinte(c)); poserCookie(res, '', 0); return { ok: true }; }],
    ['POST', '/api/oubli', 'public', ({ req, b }) => {
      const email = courriel(b.email); freiner(req, 'oubli', 10, HEURE); freiner(req, 'oubli-compte', 3, HEURE, email);
      const u = db.un('SELECT id FROM utilisateurs WHERE email=?', email);
      if (u) {
        const j = jeton(); db.faire('INSERT INTO reinitialisations VALUES (?,?,?)', empreinte(j), u.id, Date.now() + HEURE);
        poster(email, `${MARQUE} : nouveau mot de passe`, `Bonjour,\n\nPour choisir un nouveau mot de passe, ouvrez ce lien dans l'heure :\n${config.url}/reinitialiser#${j}\n\nSi vous n'avez rien demandé, ignorez ce message : votre mot de passe ne change pas.`);
      }
      return { ok: true };
    }],
    ['POST', '/api/reinitialiser', 'public', async ({ req, res, b }) => {
      freiner(req, 'reinitialiser', 20, HEURE);
      const h = empreinte(texte(b.jeton, 'Lien', 100)), mdp = await hacher(motDePasse(b.motdepasse));
      const u = db.transaction(() => {
        const r = db.un('SELECT utilisateur FROM reinitialisations WHERE hash=? AND expire>?', h, Date.now()) || refuser(400, 'Ce lien a expiré ou a déjà servi. Demandez-en un nouveau.');
        db.faire('UPDATE utilisateurs SET mdp=? WHERE id=?', mdp, r.utilisateur);
        db.faire('DELETE FROM reinitialisations WHERE utilisateur=?', r.utilisateur); db.faire('DELETE FROM sessions WHERE utilisateur=?', r.utilisateur);
        return r.utilisateur;
      });
      ouvrirSession(res, u); return { ok: true };
    }],
    ['POST', '/api/invitation/lire', 'public', ({ req, b }) => { freiner(req, 'invitation', 60, HEURE); const i = invitation(b.jeton); return { entreprise: i.entreprise, email: i.email }; }],
    ['POST', '/api/invitation/accepter', 'public', async ({ req, res, b }) => {
      freiner(req, 'invitation', 60, HEURE);
      const nom = texte(b.nom, 'Nom'), mdp = motDePasse(b.motdepasse); invitation(b.jeton);
      if (b.cgv !== true) refuser(400, 'Acceptez les conditions générales pour créer le compte.');
      const h = await hacher(mdp), id = nouvelId(), n = Date.now();
      db.transaction(() => {
        const i = invitation(b.jeton);
        if (db.un('SELECT 1 x FROM utilisateurs WHERE email=?', i.email)) refuser(409, 'Un compte existe déjà avec cette adresse.');
        db.faire('INSERT INTO utilisateurs VALUES (?,?,?,?,?,?,?,?)', id, i.org, i.email, nom, h, i.role, n, n);
        db.faire('DELETE FROM invitations WHERE id=?', i.id);
      });
      ouvrirSession(res, id); return { ok: true };
    }],

    ['GET', '/api/session', 'lecture', ({ u }) => infoSession(u)],
    ['GET', '/api/dossiers', 'lecture', ({ u }) => db.tous('SELECT * FROM dossiers WHERE org=? AND supprime_le IS NULL ORDER BY maj_le DESC', u.org).map(l => resumer(rendre(l)))],
    ['POST', '/api/dossiers', 'ecriture', ({ u, b }) => ajouterDossier(u, b.donnees ? nettoyer(b.donnees) : nouveauDossier())],
    ['GET', '/api/dossiers/:id', 'lecture', ({ u, id }) => rendre(lireDossier(u, id))],
    ['PUT', '/api/dossiers/:id', 'ecriture', ({ u, id, b }) => {
      const d = nettoyer(b.donnees); lireDossier(u, id);
      if (!db.faire('UPDATE dossiers SET donnees=?, version=version+1, maj_le=?, maj_par=? WHERE id=? AND org=? AND version=? AND supprime_le IS NULL', JSON.stringify(d), Date.now(), u.id, id, u.org, Number(b.version) || 0))
        refuser(409, 'Ce dossier a été modifié ailleurs depuis son ouverture.');
      const l = lireDossier(u, id); return { version: l.version, maj: l.maj_le };
    }],
    ['POST', '/api/dossiers/:id/dupliquer', 'ecriture', ({ u, id }) => { const d = rendre(lireDossier(u, id)).donnees; return ajouterDossier(u, { ...d, titre: `${d.titre} (copie)`.slice(0, 120), etat: 'en_cours', courrier: null }); }],
    ['DELETE', '/api/dossiers/:id', 'ecriture', ({ u, id }) => { lireDossier(u, id); db.faire('UPDATE dossiers SET supprime_le=? WHERE id=? AND org=?', Date.now(), id, u.org); return { ok: true }; }],
    ['POST', '/api/dossiers/:id/restaurer', 'ecriture', ({ u, id }) => { if (!db.faire('UPDATE dossiers SET supprime_le=NULL WHERE id=? AND org=?', id, u.org)) refuser(404, 'Ce dossier n\'existe plus.'); return { ok: true }; }],

    ['GET', '/api/equipe', 'lecture', ({ u }) => ({
      membres: db.tous('SELECT id,nom,email,role FROM utilisateurs WHERE org=? ORDER BY cree_le', u.org),
      invitations: u.role === 'proprietaire' ? db.tous('SELECT id,email,role,expire FROM invitations WHERE org=? AND expire>? ORDER BY expire', u.org, Date.now()) : [],
    })],
    ['POST', '/api/equipe/invitations', 'proprietaire', async ({ req, u, b }) => {
      freiner(req, 'inviter', 30, HEURE, u.org);
      if (!acces(u.orga)) refuser(402, 'Votre essai est terminé. Abonnez-vous pour inviter.');
      const email = courriel(b.email), role = b.role === 'lecteur' ? 'lecteur' : 'membre';
      if (db.un('SELECT 1 x FROM utilisateurs WHERE email=?', email)) refuser(409, 'Cette personne a déjà un compte.');
      const j = jeton(), lien = `${config.url}/invitation#${j}`;
      db.transaction(() => { db.faire('DELETE FROM invitations WHERE org=? AND email=?', u.org, email); db.faire('INSERT INTO invitations VALUES (?,?,?,?,?,?)', nouvelId(), empreinte(j), u.org, email, role, Date.now() + 7 * JOUR); });
      const envoye = await poster(email, `${u.orga.nom} vous invite sur ${MARQUE}`, `Bonjour,\n\n${u.nom} vous invite à rejoindre l'espace « ${u.orga.nom} » sur ${MARQUE}.\nOuvrez ce lien sous 7 jours :\n${lien}`);
      return { lien, envoye };
    }],
    ['DELETE', '/api/equipe/invitations/:id', 'proprietaire', ({ u, id }) => { db.faire('DELETE FROM invitations WHERE id=? AND org=?', id, u.org); return { ok: true }; }],
    ['DELETE', '/api/equipe/:id', 'proprietaire', ({ u, id }) => { if (id === u.id) refuser(400, 'Vous ne pouvez pas retirer votre propre accès.'); if (!db.faire('DELETE FROM utilisateurs WHERE id=? AND org=?', id, u.org)) refuser(404, 'Cette personne n\'est plus dans l\'équipe.'); return { ok: true }; }],

    ['PUT', '/api/compte', 'compte', ({ u, b }) => {
      db.faire('UPDATE utilisateurs SET nom=? WHERE id=?', texte(b.nom, 'Nom'), u.id);
      if (u.role === 'proprietaire') db.faire('UPDATE organisations SET nom=? WHERE id=?', texte(b.entreprise, 'Entreprise'), u.org);
      return { ok: true };
    }],
    ['POST', '/api/compte/motdepasse', 'compte', async ({ req, u, b }) => {
      freiner(req, 'mdp', 10, HEURE, u.id);
      const neuf = motDePasse(b.nouveau);
      if (!await verifier(String(b.actuel ?? '').slice(0, 200), u.mdp)) refuser(400, 'Le mot de passe actuel est incorrect.');
      db.faire('UPDATE utilisateurs SET mdp=? WHERE id=?', await hacher(neuf), u.id);
      db.faire('DELETE FROM sessions WHERE utilisateur=? AND hash<>?', u.id, u.session); return { ok: true };
    }],
    // Portabilité : toutes les données de l'entreprise, même sans abonnement.
    ['GET', '/api/compte/export', 'proprietaire', ({ u, res }) => {
      res.setHeader('content-disposition', `attachment; filename="export-${new Date().toISOString().slice(0, 10)}.json"`);
      return { entreprise: u.orga.nom, exporte_le: new Date().toISOString(), equipe: db.tous('SELECT nom,email,role FROM utilisateurs WHERE org=?', u.org), dossiers: db.tous('SELECT * FROM dossiers WHERE org=? AND supprime_le IS NULL', u.org).map(rendre) };
    }],
    ['DELETE', '/api/compte', 'proprietaire', async ({ req, res, u, b }) => {
      freiner(req, 'mdp', 10, HEURE, u.id);
      if (!await verifier(String(b.motdepasse ?? '').slice(0, 200), u.mdp)) refuser(400, 'Mot de passe incorrect.');
      // On résilie d'abord : jamais de compte effacé qui continue d'être prélevé.
      if (u.orga.stripe_abonnement && ACTIFS.concat('unpaid', 'incomplete').includes(u.orga.abonnement)) {
        if (!stripe) refuser(502, 'L\'abonnement ne peut pas être résilié pour le moment. Rien n\'a été supprimé.');
        try { await stripe.resilier(u.orga.stripe_abonnement); } catch (e) { if (e.code !== 'resource_missing') { console.error(e.message); refuser(502, 'L\'abonnement n\'a pas pu être résilié. Rien n\'a été supprimé : réessayez.'); } }
      }
      db.faire('DELETE FROM organisations WHERE id=?', u.org); poserCookie(res, '', 0); return { ok: true };
    }],

    ['POST', '/api/facturation/abonnement', 'proprietaire', async ({ u }) => {
      if (!stripe) refuser(503, 'Le paiement en ligne n\'est pas encore ouvert.');
      if (ACTIFS.includes(u.orga.abonnement)) refuser(409, 'Votre abonnement est déjà actif.');
      let client = u.orga.stripe_client;
      if (!client) { client = (await stripe.client(u.orga, u.email)).id; db.faire('UPDATE organisations SET stripe_client=? WHERE id=?', client, u.org); }
      return { url: (await stripe.paiement(client, config.url)).url };
    }],
    ['POST', '/api/facturation/portail', 'proprietaire', async ({ u }) => { if (!stripe || !u.orga.stripe_client) refuser(400, 'Aucun abonnement à gérer.'); return { url: (await stripe.portail(u.orga.stripe_client, config.url)).url }; }],
  ].map(([m, c, droit, f]) => ({ m, re: new RegExp(`^${c.replace(':id', '([a-z0-9]{16})')}$`), droit, f }));

  async function webhook(req, res) {
    if (!stripe) refuser(404, 'Introuvable');
    const corps = await lireCorps(req, 1e6);
    if (!signatureStripe(corps, req.headers['stripe-signature'], config.stripe.secret)) refuser(400, 'Signature invalide');
    const o = JSON.parse(corps).data?.object ?? {};
    const id = o.object === 'subscription' ? o.id : o.object === 'checkout.session' ? o.subscription : null;
    if (id) {
      // Les événements arrivent parfois dans le désordre : on relit l'état réel.
      const a = await stripe.abonnement(id), org = db.un('SELECT * FROM organisations WHERE stripe_client=?', a.customer);
      if (org && (!org.stripe_abonnement || org.stripe_abonnement === a.id || ACTIFS.includes(a.status))) {
        const fin = a.current_period_end ?? a.items?.data?.[0]?.current_period_end;
        db.faire('UPDATE organisations SET stripe_abonnement=?, abonnement=?, periode_fin=? WHERE id=?', a.id, a.status, fin ? fin * 1000 : null, org.id);
      }
    }
    return json(res, 200, { recu: true });
  }

  const entetes = res => {
    res.setHeader('content-security-policy', "default-src 'none'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
    res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'same-origin');
    res.setHeader('permissions-policy', 'camera=(), microphone=(), geolocation=()');
    if (securise) res.setHeader('strict-transport-security', 'max-age=31536000');
  };
  const json = (res, code, o) => { const c = Buffer.from(JSON.stringify(o)); res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-length': c.length }); res.end(c); };
  const html = (res, code, s) => { res.writeHead(code, { 'content-type': TYPES['.html'], 'cache-control': 'no-cache' }); res.end(s); };

  const fichiers = new Map(), pub = join(config.racine, 'public');
  async function statique(req, res, chemin) {
    const f = normalize(join(pub, chemin));
    if (!f.startsWith(pub + sep) || !TYPES[extname(f)]) return false;
    let c = fichiers.get(f);
    try {
      const s = await stat(f);
      if (!c || c.m !== s.mtimeMs) { const d = await readFile(f); fichiers.set(f, c = { m: s.mtimeMs, d, etag: `"${createHash('sha256').update(d).digest('base64url').slice(0, 20)}"`, z: /\.(js|css|html|svg|txt)$/.test(f) ? gzipSync(d) : null }); }
    } catch { return false; }
    res.setHeader('etag', c.etag); res.setHeader('cache-control', /\.(woff2|webp|png)$/.test(f) ? 'public, max-age=604800' : 'no-cache'); res.setHeader('vary', 'accept-encoding');
    if (req.headers['if-none-match'] === c.etag) { res.writeHead(304); res.end(); return true; }
    const z = c.z && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    res.writeHead(200, { 'content-type': TYPES[extname(f)], ...(z && { 'content-encoding': 'gzip' }) }); res.end(z ? c.z : c.d); return true;
  }

  async function traiter(req, res) {
    entetes(res);
    const chemin = new URL(req.url, 'http://x').pathname;
    if (chemin === '/sante') { db.un('SELECT 1 x'); return json(res, 200, { ok: true }); }
    if (chemin === '/stripe/webhook' && req.method === 'POST') return webhook(req, res);
    if (chemin.startsWith('/api/')) {
      let trouve;
      for (const r of routes) { const m = r.m === req.method && r.re.exec(chemin); if (m) { trouve = [r, m[1]]; break; } }
      if (!trouve) refuser(404, 'Introuvable');
      const [r, id] = trouve; let b = {};
      if (req.method !== 'GET') {
        if (req.headers.origin && req.headers.origin !== new URL(config.url).origin) refuser(403, 'Origine refusée.');
        if (!/^application\/json\b/.test(req.headers['content-type'] || '')) refuser(415, 'JSON attendu.');
        try { b = JSON.parse(await lireCorps(req, 2e6)); } catch (e) { if (e instanceof Erreur) throw e; refuser(400, 'Requête illisible.'); }
        if (!b || typeof b !== 'object') refuser(400, 'Requête illisible.');
      }
      let u = null;
      if (r.droit !== 'public') {
        u = quiEst(req) || refuser(401, 'Votre session a expiré. Reconnectez-vous.');
        if (r.droit === 'proprietaire' && u.role !== 'proprietaire') refuser(403, 'Réservé au propriétaire du compte.');
        if (r.droit === 'ecriture') {
          if (u.role === 'lecteur') refuser(403, 'Votre accès est en lecture seule.');
          if (!acces(u.orga)) refuser(402, 'Votre essai est terminé. Vos dossiers restent consultables ; abonnez-vous pour les modifier.');
        }
      }
      return json(res, 200, await r.f({ req, res, u, b, id }));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') refuser(405, 'Méthode refusée');
    if (chemin === '/app' && !quiEst(req)) { res.writeHead(302, { location: '/connexion', 'cache-control': 'no-store' }); return res.end(); }
    if (vues[chemin]) return html(res, 200, vues[chemin]);
    if (await statique(req, res, chemin)) return;
    return html(res, 404, vues.introuvable);
  }

  const serveur = createServer((req, res) => traiter(req, res).catch(e => {
    if (res.headersSent) return res.destroy();
    if (!(e instanceof Erreur)) console.error(req.method, req.url.split('?')[0], e);
    json(res, e instanceof Erreur ? e.code : 500, { erreur: e instanceof Erreur ? e.message : 'Une erreur est survenue de notre côté. Réessayez.' });
  }));
  serveur.requestTimeout = 30000;
  return serveur;
}

function lireCorps(req, max) {
  return new Promise((ok, ko) => {
    const m = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > max) { ko(new Erreur(413, 'Envoi trop volumineux.')); req.resume(); } else m.push(c); });
    req.on('end', () => ok(Buffer.concat(m))); req.on('error', ko);
  });
}
