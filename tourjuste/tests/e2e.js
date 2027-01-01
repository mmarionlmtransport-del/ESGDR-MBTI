// Parcours complet dans un navigateur : npm run e2e. Captures dans $CAPTURES si défini.
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { lireConfig } from '../server/config.js';
import { ouvrir } from '../server/db.js';
import { creerApp } from '../server/app.js';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');

const db = ouvrir(join(mkdtempSync(join(tmpdir(), 'tj-')), 'e2e.db')), config = { ...lireConfig({}) };
const app = creerApp({ config, db, courrier: { envoyer: async () => false } }).listen(0);
await new Promise(r => app.once('listening', r)); const U = config.url = `http://localhost:${app.address().port}`;
const nav = await chromium.launch(), erreurs = [];
const ctx = await nav.newContext({ viewport: { width: 1280, height: 860 }, locale: 'fr-FR', acceptDownloads: true }), p = await ctx.newPage();
const suivre = x => { x.on('pageerror', e => erreurs.push(String(e))); x.on('console', m => m.type() === 'error' && !/409/.test(m.text()) && erreurs.push(m.text())); }; suivre(p);
const photo = async (n, x = p, o = {}) => { if (process.env.CAPTURES) await x.screenshot({ path: join(process.env.CAPTURES, `${n}.png`), ...o }); };
const deborde = async (n, x = p) => assert.ok(await x.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `débordement : ${n}`);
try {
  await p.goto(U); await deborde('accueil'); await photo('accueil', p, { fullPage: true });
  assert.match(await p.textContent('#c-verdict'), /vous perdez 1\s155 €/);
  await p.goto(`${U}/inscription`);
  for (const [k, v] of Object.entries({ entreprise: 'Transports Test', nom: 'Test', email: 't@exemple.fr', motdepasse: 'mot-de-passe-long' })) await p.fill(`#f-${k}`, v);
  await p.check('#f-cgv'); await p.click('button[type=submit]'); await p.waitForSelector('.vide'); await photo('vide');
  // Saisie complète au clavier d'un dossier neuf
  await p.click('.vide [data-a=creer]'); await p.waitForSelector('.grille'); await p.fill('#titre', 'Contrat Nord');
  const v = { jours: '22', routes: '1', volume: '1 700', prixActuel: '2,45', qualiteActuel: '180', autresActuel: '90', retenuesActuel: '0', palierActuel: '0', tauxActuel: '0', prixOffre: '2.20', qualiteOffre: '280', autresOffre: '90', retenuesOffre: '0', palierOffre: '200', tauxOffre: '25', chauffeurs: '2 750', remplacements: '8', vehicules: '520', assurances: '140', km: '3100', conso: '8,5', prixGazole: '1,40', entretienKm: '0,06', litiges: '60', fraisGeneraux: '350', dirigeant: '300', margeVisee: '8', partCarburant: '7', gazoleRef: '1,25' };
  await p.click('#f-jours-0'); for (const x of Object.values(v)) { await p.keyboard.press('Control+A'); await p.keyboard.type(x); await p.keyboard.press('Enter'); }
  assert.match(await p.textContent('#pied'), /-785\s€/);
  await p.fill('#f-volume-0', 'abc'); assert.equal(await p.getAttribute('#f-volume-0', 'aria-invalid'), 'true'); await p.press('#f-volume-0', 'Tab'); assert.match(await p.inputValue('#f-volume-0'), /1\s700/);
  await p.click('[data-a=copier-tournee]'); await p.waitForSelector('#nom-1'); await p.fill('#f-volume-1', '2900');
  await p.fill('#f-km-0', '3000'); await p.hover('tr:has(#f-km-0)'); await p.click('[data-c=km].recopier'); assert.match(await p.inputValue('#f-km-1'), /3\s000/);
  await p.click('#toast button'); assert.match(await p.inputValue('#f-km-1'), /3\s100/); await p.fill('#f-km-0', '3100');
  await p.waitForFunction(() => document.getElementById('etat').textContent === 'Enregistré'); await photo('saisie'); await deborde('saisie');
  await p.reload(); await p.waitForSelector('#nom-1'); assert.equal(await p.inputValue('#titre'), 'Contrat Nord'); assert.match(await p.inputValue('#f-volume-1'), /2\s900/);
  const aller = async o => { await p.click(`.onglets a[href$="-${o}"]`); await p.waitForSelector(`.onglet.${o}`); await deborde(o); };
  await aller('synthese'); assert.match(await p.textContent('.verdict'), /Tournée à perte : Tournée 1/); 
  // Exemple de la feuille d'origine
  await p.goto(`${U}/demo`); await p.waitForSelector('.verdict'); assert.match(await p.textContent('.verdict'), /perdre 427 € par mois/); await photo('synthese'); await photo('synthese-longue', p, { fullPage: true });
  await aller('negociation'); await p.fill('#s-hausse', '0.25'); assert.match(await p.textContent('#sim'), /411 € par mois/); assert.match(await p.textContent('.deux-cles'), /\+0,13 €.*\+0,22 €/s); await photo('negociation', p, { fullPage: true });
  await aller('contrat'); assert.match(await p.textContent('#info-contrat'), /4 mois et \d semaines|6 mois/); await p.selectOption('#p-penalites', 'Alerte'); await photo('contrat');
  await aller('pieces'); await p.selectOption('#x-bilan', 'Reçu'); await photo('pieces');
  await aller('courrier'); const c = await p.inputValue('#courrier'); assert.match(c, /Tournée A : 2,39 € par colis, au lieu de 2,15 €/); assert.match(c, /plafond mensuel de pénalités/); assert.doesNotMatch(c, /marge|coût complet/i); await photo('courrier');
  await aller('rapport'); const [f] = await Promise.all([p.waitForEvent('download'), p.click('[data-a=csv]')]); assert.match(f.suggestedFilename(), /\.csv$/);
  if (process.env.CAPTURES) writeFileSync(join(process.env.CAPTURES, 'rapport.pdf'), await p.pdf({ format: 'A4', printBackground: true })); await photo('rapport', p, { fullPage: true });
  await p.click('a.retour'); await p.waitForSelector('.dossiers'); await photo('liste');
  // Conflit entre deux onglets
  await p.goto(`${U}/app`); await p.click('.dossiers a'); await p.click('.onglets a[href$=saisie]'); await p.waitForSelector('.grille');
  const q = await ctx.newPage(); suivre(q); await q.goto(p.url()); await q.waitForSelector('.grille'); await q.fill('#donneur', 'Autre'); await q.waitForFunction(() => document.getElementById('etat').textContent === 'Enregistré');
  await p.fill('#donneur', 'Moi'); await p.waitForSelector('dialog[open]'); await p.click('dialog button[value=oui]'); await p.waitForFunction(() => document.getElementById('titre')?.value.endsWith('(ma version)')); assert.equal(await p.inputValue('#donneur'), 'Moi'); await q.close();
  // Modification puis départ immédiat : rien n'est perdu
  await p.fill('#societe', 'Dernière frappe'); await p.click('a.retour'); await p.waitForSelector('.dossiers'); assert.match(await p.textContent('.dossiers'), /Dernière frappe/);
  await p.click('.dossiers li:has-text("ma version") a'); await p.click('[data-a=supprimer]'); await p.click('dialog button[value=oui]'); await p.waitForSelector('.dossiers'); assert.equal(await p.locator('.dossiers li').count(), 1); await p.click('#toast button'); await p.waitForFunction(() => document.querySelectorAll('.dossiers li').length === 2);
  // Injection dans un titre
  await p.click('.dossiers a'); await p.fill('#titre', '"><img src=x onerror=alert(1)>'); await p.click('a.retour'); await p.waitForSelector('.dossiers'); assert.equal(await p.locator('.dossiers img').count(), 0);
  await p.goto(`${U}/app#compte`); await p.waitForSelector('.compte'); await p.fill('#i-email', 'c@exemple.fr'); await p.click('[data-f=inviter] button'); await p.waitForSelector('#lien code'); await photo('compte', p, { fullPage: true });
  const lien = await p.textContent('#lien code'), inv = await (await nav.newContext()).newPage(); suivre(inv); await inv.goto(lien); await inv.waitForFunction(() => /Transports Test/.test(document.getElementById('invite').textContent));
  await inv.fill('#f-nom', 'Compta'); await inv.fill('#f-motdepasse', 'mot-de-passe-long'); await inv.check('#f-cgv'); await inv.click('button[type=submit]'); await inv.waitForSelector('.dossiers');
  // Téléphone, et thème sombre
  const m = await (await nav.newContext({ viewport: { width: 375, height: 760 }, hasTouch: true, colorScheme: 'dark' })).newPage(); suivre(m);
  await m.goto(U); await deborde('accueil téléphone', m); await photo('m-accueil', m);
  await m.goto(`${U}/demo`); for (const o of ['synthese', 'saisie', 'negociation', 'contrat', 'pieces', 'courrier', 'rapport']) { await m.click(`.onglets a[href$="-${o}"]`); await m.waitForSelector(`.onglet.${o}`); await deborde(`${o} téléphone`, m); await photo(`m-${o}`, m); }
  assert.deepEqual(erreurs, []); console.log('Parcours complet réussi.');
} catch (e) { console.error(e, erreurs); await photo('echec').catch(() => {}); process.exitCode = 1; }
await nav.close(); app.close(); app.closeAllConnections(); db.fermer();
