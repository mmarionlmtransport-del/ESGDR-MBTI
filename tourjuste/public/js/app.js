import { h, poser, lireNombre, afficher } from './html.js';
import { api, DEMO } from './api.js';
import { CHAMPS, nouveauDossier, nouvelleTournee, borner, STATUTS_POINT } from './modele.js';
import { calculer } from './calcul.js';
import { exemple } from './exemples.js';
import * as V from './vues.js';

const $ = id => document.getElementById(id), champ = Object.fromEntries(CHAMPS.map(c => [c.c, c]));
const S = { session: null, liste: [], filtre: '', dossier: null, onglet: 'synthese', sim: null, col: 0, ecrire: false, etroit: false };
const zero = () => ({ hausse: 0, volume: 0, gazole: 0, sansPalier: false });
const mq = matchMedia('(max-width: 720px)'); S.etroit = mq.matches;

// ---- Messages
let minuterie;
function toast(texte, action) {
  clearTimeout(minuterie); const t = $('toast');
  poser(t, h`<span>${texte}</span>${action && h`<button>${action.l}</button>`}`); t.className = 'visible';
  if (action) t.querySelector('button').onclick = () => { t.className = ''; action.f(); };
  minuterie = setTimeout(() => { t.className = ''; }, action ? 8000 : 4000);
}
function demander({ titre, texte, oui, danger, champ: c, non = 'Annuler' }) {
  const d = $('dialogue');
  poser(d, h`<form method="dialog"><h2>${titre}</h2><p>${texte}</p>${c && h`<label for="dlg">${c}</label><input id="dlg" type="password" autocomplete="current-password" required>`}<div class="actions"><button class="bouton contour" value="non" formnovalidate>${non}</button><button class="bouton ${danger && 'danger'}" value="oui">${oui}</button></div></form>`);
  return new Promise(r => { d.returnValue = 'non'; d.onclose = () => r(d.returnValue === 'oui' ? (c ? $('dlg').value : true) : false); d.showModal(); });
}

// ---- Enregistrement automatique : un seul envoi à la fois, rien n'est perdu entre deux.
let attente, envoi = null, revisionLocale = 0, revisionEnvoyee = 0;
const sale = () => S.dossier && revisionLocale !== revisionEnvoyee;
const dire = (t, e) => { const x = $('etat'); if (x) { x.textContent = t; x.className = e ? 'erreur' : ''; } };
function modifie() { revisionLocale++; dire('Modifications en cours'); clearTimeout(attente); attente = setTimeout(enregistrer, 700); }
async function enregistrer() {
  clearTimeout(attente);
  if (envoi) { await envoi; return sale() ? enregistrer() : true; }
  if (!sale()) return true;
  const dos = S.dossier, n = revisionLocale;
  envoi = api.enregistrer(dos.id, dos.version, dos.donnees).then(r => { dos.version = r.version; revisionEnvoyee = n; dire(sale() ? 'Modifications en cours' : 'Enregistré'); return true; }, e => { dire('Non enregistré', true); S.echec = e; return false; });
  const ok = await envoi; envoi = null;
  if (ok) return sale() ? enregistrer() : true;
  if (S.echec.code === 409) {
    if (await demander({ titre: 'Dossier modifié ailleurs', texte: 'Une autre personne, ou un autre onglet, a changé ce dossier. Gardez votre version dans une copie, ou ouvrez la dernière version enregistrée.', oui: 'Garder ma version en copie', non: 'Ouvrir la dernière version' })) {
      try { const c = await api.creer({ ...dos.donnees, titre: `${dos.donnees.titre} (ma version)`.slice(0, 120) }); revisionEnvoyee = revisionLocale; location.hash = `d-${c.id}-${S.onglet}`; } catch (e) { toast(e.message); return false; }
    } else { revisionEnvoyee = revisionLocale; S.dossier = null; await router(); }
    return true;
  }
  toast(S.echec.message, { l: 'Réessayer', f: enregistrer }); return false;
}
addEventListener('beforeunload', e => { if (sale()) { enregistrer(); e.preventDefault(); } });
addEventListener('visibilitychange', () => { if (document.hidden && sale()) enregistrer(); });

// ---- Navigation
let ancien = location.hash;
async function router() {
  const m = /^#d-([a-z0-9]{16})-(\w+)$/.exec(location.hash);
  if (sale() && (!m || m[1] !== S.dossier.id) && !await enregistrer()) { history.replaceState(null, '', ancien); return; }
  const meme = ancien === location.hash; ancien = location.hash;
  try {
    if (m && V.ONGLETS[m[2]]) {
      if (S.dossier?.id !== m[1]) { S.dossier = await api.dossier(m[1]); S.sim = zero(); S.col = 0; revisionLocale = revisionEnvoyee = 0; }
      S.onglet = m[2]; rendreDossier();
    } else if (location.hash === '#compte' && !DEMO) {
      S.dossier = null; [S.session, S.equipe] = await Promise.all([api.session(), api.equipe()]); rendre(V.compte(S.session, S.equipe), 'compte');
    } else { S.dossier = null; S.liste = await api.dossiers(); rendre(V.liste(S.liste, S.filtre, S.ecrire), 'dossiers'); }
    if (!meme) scrollTo(0, 0);
  } catch (e) { if (e.code === 401) return; S.dossier = null; rendre(h`<div class="large"><div class="vide"><h1>${e.code === 404 ? 'Dossier introuvable' : 'Chargement impossible'}</h1><p>${e.code !== undefined ? e.message : 'Une erreur est survenue.'}</p><p><a class="bouton" href="#dossiers">Voir les dossiers</a></p></div></div>`, 'dossiers'); if (e.code === undefined) console.error(e); }
}
const rendre = (corps, actif) => poser($('app'), V.cadre(S.session, corps, actif));
function rendreDossier() {
  const f = document.activeElement?.id, def = document.querySelector('.grille')?.scrollLeft;
  rendre(V.dossier(S, calculer(S.dossier.donnees)), 'dossiers');
  document.querySelector('.onglets [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  if (def) document.querySelector('.grille')?.scrollTo({ left: def });
  if (f) $(f)?.focus({ preventScroll: true });
}
function changer(f, annulable) {
  const avant = annulable && structuredClone(S.dossier.donnees), dos = S.dossier; f(dos.donnees); modifie(); S.col = Math.min(S.col, dos.donnees.tournees.length - 1); rendreDossier();
  if (annulable) toast(annulable, { l: 'Annuler', f: () => { if (S.dossier !== dos) return; dos.donnees = avant; modifie(); rendreDossier(); } });
}

// ---- Saisie
document.addEventListener('input', e => {
  const t = e.target, d = S.dossier?.donnees, x = t.dataset;
  if (t.id === 'filtre') { S.filtre = t.value; const p = t.selectionStart; rendre(V.liste(S.liste, S.filtre, S.ecrire), 'dossiers'); $('filtre').focus(); $('filtre').setSelectionRange(p, p); return; }
  if (!d) return;
  if (x.sim && t.type === 'range') { S.sim[x.sim] = Number(t.value); $(`o-${x.sim}`).textContent = V.FORMATS[x.sim](S.sim[x.sim]); poser($('sim'), V.resultatSimulation(d, S.sim)); return; }
  if (!S.ecrire) return;
  if (t.id === 'titre') d.titre = t.value;
  else if (t.id === 'courrier') d.courrier = t.value;
  else if (x.nom !== undefined) d.tournees[x.nom].nom = t.value;
  else if (x.d && t.tagName === 'INPUT') d[x.d] = t.value;
  else if (x.note) (d.contrat.points[x.note] ??= { statut: STATUTS_POINT[0], note: '' }).note = t.value;
  else if (x.c || x.k === 'partCA') {
    const c = x.c ? champ[x.c] : { type: 'pct', max: 1 }, v = lireNombre(t.value, c.type), b = v === undefined ? undefined : borner(v, c);
    t.setAttribute('aria-invalid', b === undefined); if (b === undefined) return;
    if (x.c) { d.tournees[x.i][x.c] = b; poser($('pied'), V.piedSaisie(calculer(d), S.etroit ? [S.col] : d.tournees.map((_, i) => i))); } else d.contrat.partCA = b;
  } else return;
  modifie();
});
document.addEventListener('change', e => {
  const t = e.target, d = S.dossier?.donnees, x = t.dataset; if (!d) return;
  if (x.sim === 'sansPalier') { S.sim.sansPalier = t.checked; poser($('sim'), V.resultatSimulation(d, S.sim)); return; }
  if (!S.ecrire) return;
  if (x.c || x.k === 'partCA') {
    const c = x.c ? champ[x.c] : { type: 'pct', max: 1 }, v = x.c ? d.tournees[x.i][x.c] : d.contrat.partCA;
    if (t.getAttribute('aria-invalid') === 'true') toast(`« ${t.value} » n'est pas une valeur possible ici${c.max !== undefined ? ` (maximum ${afficher(c.max, c.type)})` : ''}. Valeur précédente remise.`);
    t.value = afficher(v, c.type); t.removeAttribute('aria-invalid'); if (x.k) poser($('info-contrat'), V.infoContrat(d)); return;
  }
  if (x.d && t.tagName === 'SELECT') return changer(y => { y[x.d] = t.value; });
  if (x.k) { d.contrat[x.k] = t.value; poser($('info-contrat'), V.infoContrat(d)); modifie(); return; }
  if (x.point) { (d.contrat.points[x.point] ??= { statut: '', note: '' }).statut = t.value; t.closest('li').dataset.statut = t.value; modifie(); return; }
  if (x.piece) changer(y => { y.pieces[x.piece] = t.value; });
});
// Entrée descend à la ligne suivante, comme dans un tableur.
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.dataset?.c || e.target.tagName !== 'INPUT') return;
  const l = [...document.querySelectorAll(`.grille input[data-i="${e.target.dataset.i}"][data-c]`)], s = l[l.indexOf(e.target) + (e.shiftKey ? -1 : 1)];
  e.preventDefault(); s ? (s.focus(), s.select()) : e.target.blur();
});

// ---- Actions
const actions = {
  creer: async () => { const c = await api.creer({ ...nouveauDossier(), societe: DEMO ? '' : S.session.entreprise.slice(0, 120) }); location.hash = `d-${c.id}-saisie`; },
  'creer-exemple': async () => { const c = await api.creer(exemple()); location.hash = `d-${c.id}-synthese`; },
  dupliquer: async () => { if (!await enregistrer()) return; const c = await api.dupliquer(S.dossier.id); location.hash = `d-${c.id}-${S.onglet}`; toast('Copie ouverte. L\'original n\'a pas changé.'); },
  supprimer: async () => {
    if (!await demander({ titre: 'Supprimer ce dossier ?', texte: `« ${S.dossier.donnees.titre} » disparaîtra de la liste.`, oui: 'Supprimer', danger: true })) return;
    if (!await enregistrer()) return;
    const id = S.dossier.id; await api.supprimer(id); location.hash = 'dossiers';
    toast('Dossier supprimé.', { l: 'Annuler', f: () => api.restaurer(id).then(router, e => toast(e.message)) });
  },
  'ajouter-tournee': () => changer(d => { d.tournees.push(nouvelleTournee(`Tournée ${d.tournees.length + 1}`)); S.col = d.tournees.length - 1; }),
  'copier-tournee': b => changer(d => { const t = d.tournees[b.dataset.i]; d.tournees.splice(Number(b.dataset.i) + 1, 0, { ...t, nom: `${t.nom} (copie)`.slice(0, 80) }); S.col = Number(b.dataset.i) + 1; }, 'Tournée copiée.'),
  'retirer-tournee': b => changer(d => { d.tournees.splice(b.dataset.i, 1); }, 'Tournée retirée.'),
  recopier: b => changer(d => { for (const t of d.tournees) t[b.dataset.c] = d.tournees[0][b.dataset.c]; }, 'Valeur recopiée sur toutes les tournées.'),
  colonne: b => { S.col = Number(b.dataset.i); rendreDossier(); },
  'sim-zero': () => { S.sim = zero(); rendreDossier(); },
  'courrier-refaire': () => changer(d => { d.courrier = null; }, 'Courrier rédigé à nouveau.'),
  'courrier-copier': async () => { const t = $('courrier'); try { await navigator.clipboard.writeText(t.value); toast('Texte copié.'); } catch { t.focus(); t.select(); toast('Copie refusée par le navigateur. Le texte est sélectionné : faites Ctrl+C.'); } },
  imprimer: () => print(),
  csv: () => { const d = S.dossier.donnees, a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([V.csv(d, calculer(d))], { type: 'text/csv' })); a.download = `${d.titre.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'dossier'}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); },
  deconnecter: async () => { await api.deconnecter(); location.href = '/'; },
  abonner: async () => { location.href = (await api.abonner()).url; }, portail: async () => { location.href = (await api.portail()).url; },
  'retirer-membre': async b => { if (await demander({ titre: 'Retirer cet accès ?', texte: `${b.dataset.n} ne pourra plus ouvrir vos dossiers. Les dossiers restent.`, oui: 'Retirer', danger: true })) { await api.retirerMembre(b.dataset.i); await router(); } },
  'retirer-invitation': async b => { await api.retirerInvitation(b.dataset.i); await router(); },
  'supprimer-compte': async () => { const mdp = await demander({ titre: 'Supprimer le compte ?', texte: 'L\'abonnement est résilié. Tous les dossiers et les accès de l\'équipe sont effacés aussitôt, sans retour possible. Pensez à exporter vos données avant.', oui: 'Tout supprimer', danger: true, champ: 'Votre mot de passe' }); if (mdp) { await api.supprimerCompte({ motdepasse: mdp }); location.href = '/'; } },
};
const formulaires = {
  inviter: async c => { const r = await api.inviter(c); await router(); poser($('lien'), h`<p class="note">${r.envoye ? 'Invitation envoyée. Vous pouvez aussi transmettre ce lien :' : 'Le courriel n\'est pas parti. Transmettez ce lien vous-même :'}<br><code>${r.lien}</code></p>`); },
  compte: async c => { await api.compte(c); await router(); toast('Coordonnées enregistrées.'); },
  motdepasse: async (c, f) => { await api.motdepasse(c); f.reset(); toast('Mot de passe changé. Vos autres appareils sont déconnectés.'); },
};
async function lancer(el, f) { el.disabled = true; try { await f(); } catch (e) { toast(e.code !== undefined ? e.message : 'Une erreur est survenue. Réessayez.'); if (e.code === undefined) console.error(e); } finally { el.disabled = false; } }
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) lancer(b, () => actions[b.dataset.a](b)); });
document.addEventListener('submit', e => { const f = e.target.dataset.f; if (!f) return; e.preventDefault(); lancer(e.submitter ?? e.target.querySelector('button'), () => formulaires[f](Object.fromEntries(new FormData(e.target)), e.target)); });
mq.addEventListener('change', () => { S.etroit = mq.matches; if (S.dossier && S.onglet === 'saisie') rendreDossier(); });
addEventListener('hashchange', router);

try {
  S.session = await api.session(); S.ecrire = S.session.utilisateur.role !== 'lecteur' && S.session.abonnement.ouvert;
  // La démonstration s'ouvre sur un dossier rempli.
  if (DEMO && !location.hash) { const [d] = await api.dossiers(); if (d) { history.replaceState(null, '', `#d-${d.id}-synthese`); ancien = location.hash; } }
  await router();
} catch (e) { if (e.code !== 401) poser($('app'), h`<p class="attente">${e.message}</p>`); }
