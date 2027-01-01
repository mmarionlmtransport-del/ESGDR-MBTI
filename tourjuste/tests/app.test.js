import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHmac } from 'node:crypto';
import { lireConfig } from '../server/config.js';
import { ouvrir, purger } from '../server/db.js';
import { creerApp } from '../server/app.js';
import { exemple } from '../public/js/exemples.js';

let db, app, url, faux, courriels = [], resilies = [], abo = { id: 'sub_1', customer: 'cus_1', status: 'active', items: { data: [{ current_period_end: 1900000000 }] } }, panne = false;
const MDP = 'un-mot-de-passe-solide';
before(async () => {
  faux = createServer((q, r) => {
    const rep = (o, c = 200) => { r.writeHead(c, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };
    q.resume(); q.on('end', () => {
      if (panne) return rep({ error: { message: 'panne' } }, 500);
      if (q.url === '/v1/customers') return rep({ id: 'cus_1' });
      if (q.url === '/v1/checkout/sessions') return rep({ url: 'https://checkout.exemple/1' });
      if (q.method === 'DELETE') { resilies.push(q.url); return rep({ id: 'sub_1', status: 'canceled' }); }
      rep(abo);
    });
  }).listen(0);
  await new Promise(r => faux.once('listening', r));
  const config = { ...lireConfig({ STRIPE_SECRET_KEY: 'x', STRIPE_PRICE_ID: 'p', STRIPE_WEBHOOK_SECRET: 'secret', STRIPE_API_BASE: `http://localhost:${faux.address().port}` }) };
  db = ouvrir(':memory:');
  app = creerApp({ config, db, courrier: { envoyer: async (a, s, t) => { courriels.push({ a, s, t }); return true; } } }).listen(0);
  await new Promise(r => app.once('listening', r)); url = `http://localhost:${app.address().port}`; config.url = url;
});
after(() => { app.close(); faux.close(); app.closeAllConnections(); faux.closeAllConnections(); });

function client() {
  let cookie = '';
  const f = async (m, c, corps, entetes = {}) => {
    const r = await fetch(url + c, { method: m, redirect: 'manual', headers: { cookie, ...(m !== 'GET' && { 'content-type': 'application/json' }), ...entetes }, body: m === 'GET' ? undefined : typeof corps === 'string' ? corps : JSON.stringify(corps ?? {}) });
    const s = r.headers.get('set-cookie'); if (s) { f.brut = s; cookie = s.split(';')[0]; }
    const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
    return { s: r.status, j, r };
  };
  return f;
}
let nb = 0;
async function inscrit() { const c = client(), email = `p${++nb}@exemple.fr`; const r = await c('POST', '/api/inscription', { entreprise: `E${nb}`, nom: 'P', email, motdepasse: MDP, cgv: true }); assert.equal(r.s, 200, JSON.stringify(r.j)); return Object.assign(c, { email }); }
const orgDe = email => db.un('SELECT o.* FROM organisations o JOIN utilisateurs u ON u.org=o.id WHERE u.email=?', email);

test('inscription, cookie, connexion, déconnexion', async () => {
  const c = await inscrit();
  assert.match(c.brut, /HttpOnly; SameSite=Lax/);
  assert.equal((await c('GET', '/api/session')).j.abonnement.ouvert, true);
  assert.ok(!JSON.stringify((await c('GET', '/api/session')).j).includes('mdp'));
  await c('POST', '/api/deconnexion'); assert.equal((await c('GET', '/api/session')).s, 401);
  assert.equal((await c('POST', '/api/connexion', { email: c.email, motdepasse: 'faux-faux-faux' })).s, 401);
  assert.equal((await c('POST', '/api/connexion', { email: c.email.toUpperCase(), motdepasse: MDP })).s, 200);
  assert.equal((await client()('POST', '/api/inscription', { entreprise: 'x', nom: 'x', email: c.email, motdepasse: MDP, cgv: true })).s, 409);
  assert.equal((await client()('POST', '/api/inscription', { entreprise: 'x', nom: 'x', email: 'z@z.fr', motdepasse: 'court', cgv: true })).s, 400);
});

test('cycle de vie d\'un dossier et conflit de version', async () => {
  const c = await inscrit(), { id, version } = (await c('POST', '/api/dossiers', { donnees: exemple() })).j;
  const l = (await c('GET', '/api/dossiers')).j; assert.equal(l[0].verdict, 'perte'); assert.ok(Math.abs(l[0].resultat + 427) < 1e-6);
  const d = exemple(); d.titre = 'Modifié';
  const e = await c('PUT', `/api/dossiers/${id}`, { version, donnees: d }); assert.equal(e.j.version, 2);
  assert.equal((await c('PUT', `/api/dossiers/${id}`, { version, donnees: d })).s, 409);
  d.tournees[0].volume = -5; const k = await c('PUT', `/api/dossiers/${id}`, { version: 2, donnees: d }); assert.equal(k.s, 400); assert.match(k.j.erreur, /Volume facturé par mois, tournée 1/);
  assert.equal((await c('POST', `/api/dossiers/${id}/dupliquer`)).j.donnees.titre, 'Modifié (copie)');
  await c('DELETE', `/api/dossiers/${id}`); assert.equal((await c('GET', `/api/dossiers/${id}`)).s, 404);
  await c('POST', `/api/dossiers/${id}/restaurer`); assert.equal((await c('GET', `/api/dossiers/${id}`)).s, 200);
  await c('DELETE', `/api/dossiers/${id}`); purger(db, Date.now() + 31 * 864e5 - 864e5 / 2); assert.equal(db.un('SELECT 1 x FROM dossiers WHERE id=?', id), undefined);
});

test('une entreprise n\'accède jamais aux données d\'une autre', async () => {
  const a = await inscrit(), b = await inscrit(), { id } = (await a('POST', '/api/dossiers', { donnees: exemple() })).j;
  assert.equal((await b('GET', `/api/dossiers/${id}`)).s, 404);
  assert.equal((await b('PUT', `/api/dossiers/${id}`, { version: 1, donnees: exemple() })).s, 404);
  for (const x of ['dupliquer', 'restaurer']) assert.equal((await b('POST', `/api/dossiers/${id}/${x}`)).s, 404);
  assert.equal((await b('DELETE', `/api/dossiers/${id}`)).s, 404);
  const ua = (await a('GET', '/api/session')).j.utilisateur.id; assert.equal((await b('DELETE', `/api/equipe/${ua}`)).s, 404);
  assert.equal((await b('GET', '/api/dossiers')).j.length, 0); assert.ok(!JSON.stringify((await b('GET', '/api/compte/export')).j).includes('Exemple Transport'));
  for (const p of ['/api/dossiers', '/api/session', '/api/equipe', '/api/compte/export']) assert.equal((await client()('GET', p)).s, 401);
});

test('invitation, lecture seule, droits du propriétaire', async () => {
  const p = await inscrit(), { id } = (await p('POST', '/api/dossiers', { donnees: exemple() })).j;
  const { lien } = (await p('POST', '/api/equipe/invitations', { email: 'comptable@exemple.fr', role: 'lecteur' })).j, jeton = lien.split('#')[1], l = client();
  assert.equal((await l('POST', '/api/invitation/lire', { jeton })).j.email, 'comptable@exemple.fr');
  assert.equal((await l('POST', '/api/invitation/accepter', { jeton, nom: 'C', motdepasse: MDP, cgv: true })).s, 200);
  assert.equal((await l('POST', '/api/invitation/accepter', { jeton, nom: 'C', motdepasse: MDP, cgv: true })).s, 404);
  assert.equal((await l('GET', `/api/dossiers/${id}`)).s, 200);
  assert.equal((await l('PUT', `/api/dossiers/${id}`, { version: 1, donnees: exemple() })).s, 403);
  for (const [m, c] of [['POST', '/api/equipe/invitations'], ['GET', '/api/compte/export'], ['DELETE', '/api/compte'], ['POST', '/api/facturation/abonnement']]) assert.equal((await l(m, c)).s, 403, c);
  const lid = (await l('GET', '/api/session')).j.utilisateur.id; assert.equal((await p('DELETE', `/api/equipe/${lid}`)).s, 200); assert.equal((await l('GET', '/api/session')).s, 401);
});

test('mot de passe oublié : lien à usage unique, sessions fermées', async () => {
  const c = await inscrit(), x = client(); courriels = [];
  assert.equal((await x('POST', '/api/oubli', { email: 'inconnu@exemple.fr' })).s, 200); assert.equal(courriels.length, 0);
  await x('POST', '/api/oubli', { email: c.email }); const jeton = /#(\S+)/.exec(courriels[0].t)[1];
  assert.equal((await x('POST', '/api/reinitialiser', { jeton, motdepasse: 'nouveau-mot-de-passe' })).s, 200);
  assert.equal((await c('GET', '/api/session')).s, 401); assert.equal((await x('GET', '/api/session')).s, 200);
  assert.equal((await client()('POST', '/api/reinitialiser', { jeton, motdepasse: 'nouveau-mot-de-passe' })).s, 400);
});

test('essai terminé : lecture et export, pas de modification ; Stripe rouvre l\'accès', async () => {
  const c = await inscrit(), { id } = (await c('POST', '/api/dossiers', { donnees: exemple() })).j, org = orgDe(c.email);
  db.faire('UPDATE organisations SET essai_fin=1 WHERE id=?', org.id);
  assert.equal((await c('PUT', `/api/dossiers/${id}`, { version: 1, donnees: exemple() })).s, 402);
  assert.equal((await c('GET', `/api/dossiers/${id}`)).s, 200); assert.equal((await c('GET', '/api/compte/export')).s, 200);
  assert.equal((await c('POST', '/api/facturation/abonnement')).j.url, 'https://checkout.exemple/1');
  const evt = JSON.stringify({ type: 'customer.subscription.created', data: { object: { object: 'subscription', id: 'sub_1' } } });
  const signer = (t, s = 'secret') => ({ 'stripe-signature': `t=${t},v1=${createHmac('sha256', s).update(`${t}.${evt}`).digest('hex')}` }), t = Math.floor(Date.now() / 1000);
  const w = client();
  assert.equal((await w('POST', '/stripe/webhook', evt, signer(t, 'faux'))).s, 400); assert.equal((await w('POST', '/stripe/webhook', evt, signer(t - 1000))).s, 400); assert.equal((await w('POST', '/stripe/webhook', evt)).s, 400);
  assert.equal((await c('GET', '/api/session')).j.abonnement.ouvert, false);
  assert.equal((await w('POST', '/stripe/webhook', evt, signer(t))).s, 200);
  const s = (await c('GET', '/api/session')).j.abonnement; assert.equal(s.ouvert, true); assert.equal(s.periodeFin, 1900000000000);
  assert.equal((await c('PUT', `/api/dossiers/${id}`, { version: 1, donnees: exemple() })).s, 200); assert.equal((await c('POST', '/api/facturation/abonnement')).s, 409);
  // suppression : jamais sans résiliation
  panne = true; assert.equal((await c('DELETE', '/api/compte', { motdepasse: MDP })).s, 502); assert.ok(orgDe(c.email)); panne = false;
  assert.equal((await c('DELETE', '/api/compte', { motdepasse: 'faux' })).s, 400);
  assert.equal((await c('DELETE', '/api/compte', { motdepasse: MDP })).s, 200); assert.deepEqual(resilies, ['/v1/subscriptions/sub_1']); assert.equal(orgDe(c.email), undefined); assert.equal(db.un('SELECT count(*) n FROM dossiers WHERE org=?', org.id).n, 0);
});

test('protections HTTP', async () => {
  const c = await inscrit();
  assert.equal((await c('POST', '/api/dossiers', {}, { origin: 'https://pirate.exemple' })).s, 403);
  assert.equal((await c('POST', '/api/dossiers', '{}', { 'content-type': 'text/plain' })).s, 415);
  assert.equal((await c('POST', '/api/dossiers', '{oups')).s, 400); assert.equal((await c('POST', '/api/dossiers', 'null')).s, 400);
  assert.equal((await c('POST', '/api/dossiers', JSON.stringify({ x: 'a'.repeat(2.1e6) }))).s, 413);
  for (const p of ['/../package.json', '/%2e%2e/package.json', '/..%2fpackage.json', '/js/../../server/app.js', '/package.json']) assert.notEqual((await c('GET', p)).s, 200, p);
  const a = await client()('GET', '/app'); assert.equal(a.s, 302);
  for (const p of ['/', '/demo', '/connexion', '/inscription', '/cgv', '/mentions-legales', '/confidentialite', '/js/app.js', '/css/style.css', '/sante']) { const r = await c('GET', p); assert.equal(r.s, 200, p); assert.match(r.r.headers.get('content-security-policy'), /script-src 'self'/); }
  let s; for (let i = 0; i < 12; i++) s = (await client()('POST', '/api/connexion', { email: 'cible@exemple.fr', motdepasse: 'x' })).s; assert.equal(s, 429);
});
