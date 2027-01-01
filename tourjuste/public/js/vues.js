import { h, euro, euroSigne, prix, pourcent, nombre, afficher, dateFr } from './html.js';
import { GROUPES, CHAMPS, POINTS, PIECES, STATUTS_POINT, STATUTS_PIECE, UNITES, RELATIONS, ETATS, MAX_TOURNEES } from './modele.js';
import { simuler, haussePour, preavis, revisionDepassee, lire } from './calcul.js';
import { regle } from './regle.js';
import { rediger } from './courrier.js';
import { MARQUE } from './marque.js';
import { DEMO, STATIQUE } from './api.js';

export const ONGLETS = { synthese: 'Synthèse', saisie: 'Saisie', negociation: 'Négociation', contrat: 'Contrat', pieces: 'Pièces', courrier: 'Courrier', rapport: 'Rapport' };
const VERDICTS = { incomplet: 'À compléter', perte: 'À perte', moins: 'Rentable, en baisse', ok: 'Rentable' };
const pastille = v => h`<span class="pastille ${v}">${VERDICTS[v]}</span>`;
const options = (o, v) => Object.entries(o).map(([k, l]) => h`<option value="${k}" ${k === v && h`selected`}>${l}</option>`);
const nomT = (t, i) => t.nom || `Tournée ${i + 1}`;
const signe = x => Math.round(x * 100) < 0 ? 'neg' : '';

export function cadre(s, corps, actif) {
  const a = s.abonnement, jours = a.essaiFin && !a.statut ? Math.ceil((a.essaiFin - Date.now()) / 864e5) : null;
  return h`<header class="bandeau"><div class="large"><a class="marque" href="#dossiers"><svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#ffc914"/><path d="M6 21h20M9 21v-5M16 21V9M23 21v-5" stroke="#10213f" stroke-width="3" stroke-linecap="round" fill="none"/></svg>${MARQUE}</a>
    <nav><a href="#dossiers" ${actif === 'dossiers' && h`aria-current="page"`}>Dossiers</a>${DEMO ? !STATIQUE && h`<a class="bouton jaune" href="/inscription">Essayer</a>` : h`<a href="#compte" ${actif === 'compte' && h`aria-current="page"`}>Compte</a>`}</nav></div></header>
  ${DEMO ? h`<p class="avis">Démonstration : entreprises et chiffres fictifs. Vos essais restent dans ce navigateur.</p>`
    : !a.ouvert ? h`<p class="avis fort">Votre essai est terminé. Vos dossiers restent consultables. <a href="#compte">S'abonner pour les modifier</a></p>`
    : a.statut === 'past_due' ? h`<p class="avis fort">Le dernier paiement a échoué. <a href="#compte">Mettre à jour la carte</a></p>`
    : jours !== null && jours <= 7 ? h`<p class="avis">Essai : ${jours} jour${jours > 1 && 's'} restant${jours > 1 && 's'}. <a href="#compte">S'abonner</a></p>` : ''}
  <main>${corps}</main>`;
}

export function liste(l, filtre, ecrire) {
  const q = filtre.trim().toLowerCase(), v = l.filter(d => `${d.titre} ${d.societe} ${d.donneur}`.toLowerCase().includes(q));
  return h`<div class="large"><div class="titre"><h1>Dossiers</h1>${ecrire && h`<button class="bouton" data-a="creer">Nouveau dossier</button>`}</div>
  ${!l.length ? h`<div class="vide"><h2>Votre premier dossier</h2><p>Un dossier compare le tarif actuel et l'offre d'un donneur d'ordre, tournée par tournée. Gardez vos 3 derniers relevés d'activité et vos factures sous la main.</p>${ecrire && h`<p class="actions"><button class="bouton" data-a="creer">Créer un dossier</button><button class="bouton contour" data-a="creer-exemple">Partir d'un exemple rempli</button></p>`}</div>` : h`
  ${l.length > 5 && h`<input id="filtre" type="search" placeholder="Chercher un dossier ou un donneur d'ordre" aria-label="Chercher" value="${filtre}">`}
  <ul class="dossiers">${v.map(d => h`<li><a href="#d-${d.id}-synthese"><span class="qui"><b>${d.titre}</b><small>${[d.donneur, d.societe].filter(Boolean).join(' · ') || 'Donneur d\'ordre à renseigner'}</small></span>
    <span class="res">${d.verdict === 'incomplet' ? h`<small>${d.tournees} tournée${d.tournees > 1 && 's'}</small>` : h`<b class="${signe(d.resultat)}">${euro(d.resultat)}</b><small>par mois avec l'offre</small>`}</span>
    <span class="etats">${pastille(d.verdict)}${d.alertes > 0 && h`<span class="pastille alerte">${d.alertes} alerte${d.alertes > 1 && 's'} contrat</span>`}<small>${ETATS[d.etat]} · ${dateFr(d.maj)}</small></span></a></li>`)}</ul>${!v.length && h`<p>Aucun dossier ne correspond.</p>`}`}</div>`;
}

export function dossier(S, r) {
  const d = S.dossier.donnees, ro = !S.ecrire && h`disabled`;
  const corps = { synthese, saisie, negociation, contrat, pieces, courrier, rapport }[S.onglet](d, r, S);
  return h`<div class="large"><div class="titre dossier"><div><a class="retour" href="#dossiers">Tous les dossiers</a><h1><input id="titre" aria-label="Titre du dossier" maxlength="120" value="${d.titre}" ${ro}></h1></div>
    <div class="actions"><span id="etat" role="status"></span>${S.ecrire && h`<button class="bouton contour" data-a="dupliquer">Dupliquer</button><button class="bouton contour" data-a="supprimer">Supprimer</button>`}</div></div>
    <nav class="onglets" aria-label="Parties du dossier">${Object.entries(ONGLETS).map(([k, l]) => h`<a href="#d-${S.dossier.id}-${k}" ${k === S.onglet && h`aria-current="page"`}>${l}</a>`)}</nav></div>
    <div class="large onglet ${S.onglet}">${corps}</div>`;
}

function phrase(d, r) {
  const t = r.total;
  if (!r.actives.length) return ['Aucune donnée saisie', 'Commencez par l\'activité et les prix de votre première tournée.'];
  if (r.verdict === 'incomplet') return [`Il manque ${r.nbManquants} donnée${r.nbManquants > 1 ? 's' : ''} pour conclure`, r.actives.filter(x => x.manquants.length).map(x => `${x.nom || 'Tournée'} : ${x.manquants.map(c => c.l.replace(/\{(\w+)\}/g, (_, k) => UNITES[d.unite][k]).replace(/ :.*/, '').toLowerCase()).join(', ')}`).join('. ') + '.'];
  const perte = r.enPerte.length ? ` Tournée${r.enPerte.length > 1 ? 's' : ''} à perte : ${r.enPerte.map(x => x.nom).join(', ')}.` : '';
  if (r.verdict === 'perte') return [`Cette offre vous fait perdre ${euro(-t.resultatOffre)} par mois`, `À renégocier avant de signer.${perte}`];
  if (r.verdict === 'moins') return [`L'offre reste rentable, mais rapporte ${euro(-t.ecart)} de moins par mois`, `Il vous resterait ${euro(t.resultatOffre)} par mois.${perte}`];
  return [`L'offre est rentable : ${euro(t.resultatOffre)} par mois`, `Elle rapporte au moins autant que le tarif actuel.${perte}`];
}
const verdict = (d, r) => { const [a, b] = phrase(d, r); return h`<div class="verdict ${r.verdict}"><h2>${a}</h2><p>${b}</p></div>`; };

const LIGNES = u => [['Prix proposé', t => prix(t.prixOffre)], ['Prix de maintien', t => prix(t.maintien)], ['Prix plancher', t => prix(t.plancher)], ['Prix cible', t => prix(t.cible)], ['Prix à demander', t => prix(t.demander), 'fort'], [`Coût complet par ${u.un}`, t => prix(t.coutUnitaire)], ['Résultat actuel', t => euro(t.resultatActuel), '', t => t.resultatActuel], ['Résultat avec l\'offre', t => euro(t.resultatOffre), 'fort', t => t.resultatOffre], ['Marge avec l\'offre', t => pourcent(t.margeOffre), '', t => t.resultatOffre]];
const tableau = (d, r) => h`<div class="scroll"><table class="chiffres"><thead><tr><th>Par tournée, par mois</th>${r.actives.map((t, i) => h`<th>${nomT(t, i)}</th>`)}<th>Total</th></tr></thead><tbody>${LIGNES(UNITES[d.unite]).map(([l, f, c, s]) => h`<tr class="${c}"><th scope="row">${l}</th>${r.actives.map(t => h`<td class="${s && signe(s(t))}">${t.volume > 0 ? f(t) : '—'}</td>`)}<td class="${s && signe(s(r.total))}">${s || l.startsWith('Coût') ? f(r.total) : ''}</td></tr>`)}</tbody></table></div>`;
const chiffres = (r) => h`<dl class="cles"><div><dt>Résultat aujourd'hui</dt><dd class="${signe(r.total.resultatActuel)}">${euro(r.total.resultatActuel)}</dd><small>par mois</small></div><div><dt>Résultat avec l'offre</dt><dd class="${signe(r.total.resultatOffre)}">${euro(r.total.resultatOffre)}</dd><small>par mois</small></div><div><dt>Écart de recettes</dt><dd class="${signe(r.total.ecart)}">${euroSigne(r.total.ecart * 12)}</dd><small>sur 12 mois</small></div><div><dt>Marge avec l'offre</dt><dd class="${signe(r.total.resultatOffre)}">${pourcent(r.total.margeOffre)}</dd><small>du chiffre d'affaires</small></div></dl>`;
const couts = r => { const t = r.total, l = [['Personnel', t.personnel], ['Véhicules, assurances, entretien', t.vehicules], ['Carburant', t.carburant], ['Litiges, frais généraux, dirigeant', t.autres]]; return h`<ul class="barres">${l.map(([n, v]) => h`<li><span>${n}</span><b>${euro(v)}</b><i style="width:${t.cout > 0 ? v / t.cout * 100 : 0}%"></i></li>`)}</ul>`; };
const reglesT = (d, r) => h`<div class="regles">${r.actives.map((t, i) => t.volume > 0 && h`<section><h3>${nomT(t, i)}</h3><p>${t.plancher > t.prixOffre ? `Il manque ${prix(t.plancher - t.prixOffre)} par ${UNITES[d.unite].un} pour couvrir les coûts.` : t.demander > t.prixOffre ? `Coûts couverts. Demandez ${prix(t.demander)}.` : 'L\'offre atteint déjà le prix à demander.'}</p>${regle({ plancher: t.plancher, offre: t.prixOffre, reperes: [{ l: 'Maintien', v: t.maintien, c: 'maintien' }, { l: 'Cible', v: t.cible, c: 'cible' }], un: UNITES[d.unite].un })}</section>`)}</div>`;
const LECTURE = h`<dl class="lecture"><div><dt>Plancher</dt><dd>coûts couverts, sans marge</dd></div><div><dt>Maintien</dt><dd>même chiffre d'affaires qu'aujourd'hui</dd></div><div><dt>Cible</dt><dd>coûts couverts et marge visée</dd></div><div><dt>À demander</dt><dd>le plus élevé entre maintien et cible</dd></div></dl>`;
const revision = r => r.total.revision !== 0 && r.total.revision > 0 ? h`<p class="note">Le gazole a monté depuis la référence. La révision carburant représente environ <b>${euro(r.total.revision)} par mois</b> : vérifiez qu'elle figure sur vos factures. Estimation à recalculer avec l'indice du contrat ou du CNR.</p>` : '';

function synthese(d, r, S) {
  return h`${verdict(d, r)}${r.verdict === 'incomplet' ? h`<p><a class="bouton" href="#d-${S.dossier.id}-saisie">Compléter la saisie</a></p>` : h`
  ${chiffres(r)}${reglesT(d, r)}${LECTURE}${tableau(d, r)}
  <div class="deux"><section><h3>Où part l'argent, par mois</h3>${couts(r)}</section><section><h3>Contrat</h3><p>${r.alertes + r.aNegocier ? `${r.alertes} point${r.alertes > 1 ? 's' : ''} en alerte, ${r.aNegocier} à négocier.` : 'Aucun point signalé pour l\'instant.'} <a href="#d-${S.dossier.id}-contrat">Voir le contrat</a></p>${revision(r)}</section></div>
  <p class="limite">La remise au palier est calculée sur une journée moyenne. Montants HT.</p>`}`;
}

export const piedSaisie = (r, cols) => h`<tr><th scope="row">Coût du mois</th>${cols.map(i => h`<td>${euro(r.tournees[i].cout)}</td>`)}</tr><tr class="fort"><th scope="row">Résultat avec l'offre</th>${cols.map(i => h`<td class="${signe(r.tournees[i].resultatOffre)}">${r.tournees[i].manquants.length ? '—' : euro(r.tournees[i].resultatOffre)}</td>`)}</tr>`;
function saisie(d, r, S) {
  const ro = !S.ecrire && h`disabled`, u = UNITES[d.unite], lib = l => l.replace(/\{(\w+)\}/g, (_, k) => u[k]);
  const cols = S.etroit ? [S.col] : d.tournees.map((_, i) => i), nb = d.tournees.length;
  const SUFFIXE = { montant: '€', fin: '€', pct: '%', nombre: '' };
  return h`<div class="fiche"><div><label for="donneur">Donneur d'ordre ou client</label><input id="donneur" data-d="donneur" maxlength="120" value="${d.donneur}" ${ro}></div><div><label for="societe">Entreprise étudiée</label><input id="societe" data-d="societe" maxlength="120" value="${d.societe}" ${ro}></div><div><label for="unite">Prix facturé par</label><select id="unite" data-d="unite" ${ro}>${options(Object.fromEntries(Object.entries(UNITES).map(([k, v]) => [k, v.nom])), d.unite)}</select></div><div><label for="relation">Relation</label><select id="relation" data-d="relation" ${ro}>${options(RELATIONS, d.relation)}</select></div><div><label for="etat-d">Suivi</label><select id="etat-d" data-d="etat" ${ro}>${options(ETATS, d.etat)}</select></div></div>
  <div class="barre"><p>Montants HT, par mois. Les champs avec un point jaune sont nécessaires pour conclure.</p>${S.ecrire && nb < MAX_TOURNEES && h`<button class="bouton contour" data-a="ajouter-tournee">Ajouter une tournée</button>`}</div>
  ${S.etroit && nb > 1 && h`<div class="choix">${d.tournees.map((t, i) => h`<button data-a="colonne" data-i="${i}" aria-pressed="${i === S.col ? 'true' : 'false'}">${nomT(t, i)}</button>`)}</div>`}
  <div class="scroll grille"><table><thead><tr><th scope="col">Donnée</th>${cols.map(i => h`<th scope="col"><input aria-label="Nom de la tournée ${i + 1}" id="nom-${i}" data-nom="${i}" maxlength="80" placeholder="Tournée ${i + 1}" value="${d.tournees[i].nom}" ${ro}>${S.ecrire && h`<span><button data-a="copier-tournee" data-i="${i}">Copier</button>${nb > 1 && h`<button data-a="retirer-tournee" data-i="${i}">Retirer</button>`}</span>`}</th>`)}</tr></thead>
  ${GROUPES.map(g => h`<tbody><tr class="groupe"><th colspan="${cols.length + 1}" scope="rowgroup">${g.titre}</th></tr>${g.champs.map(c => h`<tr><th scope="row"><span class="${c.requis && 'requis'}">${lib(c.l)}</span>${c.aide && h`<small>${c.aide}</small>`}${nb > 1 && S.ecrire && !S.etroit && h`<button class="recopier" data-a="recopier" data-c="${c.c}" title="Mettre la valeur de la première tournée partout">Recopier partout</button>`}</th>${cols.map(i => h`<td><span class="champ" data-s="${SUFFIXE[c.type]}"><input inputmode="decimal" autocomplete="off" id="f-${c.c}-${i}" data-c="${c.c}" data-i="${i}" aria-label="${lib(c.l)}, ${nomT(d.tournees[i], i)}" value="${afficher(d.tournees[i][c.c], c.type)}" ${ro}></span></td>`)}</tr>`)}</tbody>`)}
  <tfoot id="pied">${piedSaisie(r, cols)}</tfoot></table></div>`;
}

export function resultatSimulation(d, sim) {
  const s = simuler(d, sim);
  return h`<div class="verdict ${s.verdict}"><h2>${euro(s.resultat)} par mois</h2><p>${{ perte: 'Perte : ne pas signer en l\'état.', moins: 'Rentable, mais moins de recettes qu\'aujourd\'hui.', ok: 'Rentable, recettes maintenues.' }[s.verdict]} Recettes ${euro(s.offre)}, soit ${euroSigne(s.ecart)} par rapport à aujourd'hui. Marge ${pourcent(s.marge)}.</p></div>`;
}
export const pasPrix = d => { const m = Math.max(...d.tournees.map(t => t.prixOffre ?? 0)); return m < 10 ? 0.05 : m < 100 ? 0.5 : 5; };
function negociation(d, r, S) {
  if (r.verdict === 'incomplet') return h`${verdict(d, r)}<p><a class="bouton" href="#d-${S.dossier.id}-saisie">Compléter la saisie</a></p>`;
  const u = UNITES[d.unite], eq = haussePour(d, r.total.cout), mt = haussePour(d, r.total.actuel), pas = pasPrix(d), s = S.sim, palier = d.tournees.some(t => t.palierOffre > 0 && t.tauxOffre > 0);
  const curseur = (id, l, min, max, st, v, f) => h`<div class="curseur"><label for="s-${id}">${l}</label><output id="o-${id}">${f(v)}</output><input type="range" id="s-${id}" data-sim="${id}" min="${min}" max="${max}" step="${st}" value="${v}"></div>`;
  return h`<div class="deux large-g"><section class="simu"><h2>Simuler un accord</h2>
    ${curseur('hausse', `Hausse du prix proposé, par ${u.un}`, 0, pas * 20, pas / 5, s.hausse, FORMATS.hausse)}${curseur('volume', 'Volume', -0.5, 0.5, 0.01, s.volume, FORMATS.volume)}${curseur('gazole', 'Prix du gazole', -0.3, 0.6, 0.01, s.gazole, FORMATS.gazole)}
    ${palier && h`<label class="case"><input type="checkbox" id="s-palier" data-sim="sansPalier" ${s.sansPalier && h`checked`}><span>Supprimer le palier de remise</span></label>`}
    <button class="bouton contour" data-a="sim-zero">Remettre à zéro</button><p class="limite">Les coûts hors gazole ne changent pas avec le volume. La révision carburant n'est pas comptée.</p></section>
  <section><div id="sim">${resultatSimulation(d, s)}</div><dl class="cles deux-cles"><div><dt>Hausse pour équilibrer</dt><dd>${eq === 0 ? 'Aucune' : `+${prix(eq)}`}</dd><small>sur toutes les tournées</small></div><div><dt>Hausse pour garder les recettes</dt><dd>${mt === 0 ? 'Aucune' : `+${prix(mt)}`}</dd><small>sur toutes les tournées</small></div></dl></section></div>
  <h2>Effet d'une hausse, toutes tournées</h2><div class="scroll"><table class="chiffres paliers"><thead><tr><th>Hausse par ${u.un}</th><th>Recettes</th><th>Écart avec aujourd'hui</th><th>Résultat</th><th>Lecture</th></tr></thead><tbody>${Array.from({ length: 13 }, (_, i) => { const x = Math.round(i * pas * 100) / 100, m = simuler(d, { hausse: x }); return h`<tr><th scope="row">${x ? `+${prix(x)}` : 'Offre'}</th><td>${euro(m.offre)}</td><td class="${signe(m.ecart)}">${euroSigne(m.ecart)}</td><td class="${signe(m.resultat)}">${euro(m.resultat)}</td><td>${pastille(lire(m.resultat, m.ecart))}</td></tr>`; })}</tbody></table></div>
  <h2>Si le prix bloque</h2><ul class="leviers">${palier && h`<li>Relever ou supprimer le palier de remise : ${euro(r.total.remiseOffre)} par mois en jeu.</li>`}<li>Garantir un volume minimum par jour.</li><li>Augmenter le supplément qualité, avec des critères mesurables.</li><li>Écrire la révision carburant mensuelle et sa référence.</li><li>Revoir le secteur ou les kilomètres de la tournée : le gazole coûte ${euro(r.total.carburant)} par mois.</li><li>Plafonner les pénalités mensuelles.</li></ul>`;
}
const pc = v => `${v > 0 ? '+' : ''}${Math.round(v * 100)} %`;
export const FORMATS = { hausse: v => `+${prix(v)}`, volume: pc, gazole: pc };

export const infoContrat = d => {
  const p = d.relation === 'sous-traitance' ? preavis(d.contrat.debut) : null;
  return h`${p && h`<p class="note">Si la relation s'arrêtait aujourd'hui, le contrat type donnerait un préavis de <b>${p}</b> (art. 14.2). Une clause écrite peut prévoir autre chose.</p>`}${revisionDepassee(d.contrat.revision) && h`<p class="note">La dernière révision a plus d'un an : vous pouvez demander une renégociation${d.relation === 'sous-traitance' && ' (art. 8.2)'}.</p>`}${d.contrat.partCA >= 0.5 && h`<p class="note">Ce client pèse ${pourcent(d.contrat.partCA)} de votre chiffre d'affaires. Son départ mettrait l'entreprise en danger : gardez-le en tête avant d'accepter une baisse.</p>`}`;
};
function contrat(d, r, S) {
  const ro = !S.ecrire && h`disabled`, st = d.relation === 'sous-traitance';
  return h`<div class="fiche trois"><div><label for="debut">Début de la relation</label><input id="debut" type="date" data-k="debut" value="${d.contrat.debut}" ${ro}></div><div><label for="revision">Dernière révision du prix</label><input id="revision" type="date" data-k="revision" value="${d.contrat.revision}" ${ro}></div><div><label for="partCA">Part de votre chiffre d'affaires (%)</label><input id="partCA" inputmode="decimal" data-k="partCA" value="${afficher(d.contrat.partCA, 'pct')}" ${ro}></div></div>
  <div id="info-contrat">${infoContrat(d)}</div>
  <p class="limite">Relevé factuel, pas un avis juridique : un point en alerte se soumet à un avocat. ${st ? 'Articles du contrat type de sous-traitance (code des transports, annexe IX), qui s\'applique à défaut de clause écrite et ne couvre pas les opérations ponctuelles.' : 'En relation directe avec un chargeur, le contrat type de sous-traitance ne s\'applique pas : ses articles ne sont pas affichés. Voyez avec votre conseil le contrat type qui correspond à vos marchandises.'}</p>
  <ul class="points">${POINTS.map(p => { const x = d.contrat.points[p.c] ?? { statut: STATUTS_POINT[0], note: '' }; return h`<li data-statut="${x.statut}"><div><h3>${p.l}</h3><p>${p.q}</p>${(st || p.general) && h`<small>${p.repere}</small>`}</div><div><label for="p-${p.c}" class="cache">Statut : ${p.l}</label><select id="p-${p.c}" data-point="${p.c}" ${ro}>${STATUTS_POINT.map(s => h`<option ${s === x.statut && h`selected`}>${s}</option>`)}</select><label for="n-${p.c}" class="cache">Ce que dit le contrat : ${p.l}</label><textarea id="n-${p.c}" data-note="${p.c}" rows="2" maxlength="2000" placeholder="Ce que dit le contrat" ${ro}>${x.note}</textarea></div></li>`; })}</ul>`;
}

function pieces(d, r, S) {
  const s = p => d.pieces[p.c] ?? STATUTS_PIECE[0], utiles = PIECES.filter(p => s(p) !== 'Sans objet'), recues = utiles.filter(p => s(p) === 'Reçu').length;
  return h`<h2>${recues} pièce${recues > 1 && 's'} sur ${utiles.length}</h2><div class="jauge"><i style="width:${utiles.length ? recues / utiles.length * 100 : 0}%"></i></div><ul class="points">${PIECES.map(p => h`<li data-statut="${s(p)}"><div><h3>${p.l}</h3><small>${p.pourquoi}</small></div><div><label class="cache" for="x-${p.c}">Statut : ${p.l}</label><select id="x-${p.c}" data-piece="${p.c}" ${!S.ecrire && h`disabled`}>${STATUTS_PIECE.map(o => h`<option ${o === s(p) && h`selected`}>${o}</option>`)}</select></div></li>`)}</ul>`;
}

function courrier(d, r, S) {
  if (r.verdict === 'incomplet') return h`${verdict(d, r)}<p><a class="bouton" href="#d-${S.dossier.id}-saisie">Compléter la saisie</a></p>`;
  const l = rediger(d, r);
  return h`<div class="barre"><p>${l.utile ? 'Rédigé à partir du dossier. Vos coûts et votre marge n\'y figurent pas.' : 'L\'offre atteint déjà le prix à demander et aucun point du contrat n\'est signalé : ce courrier n\'est peut-être pas utile.'} Relisez-le avant envoi.</p><span class="actions">${d.courrier !== null && S.ecrire && h`<button class="bouton contour" data-a="courrier-refaire">Rédiger à nouveau</button>`}<button class="bouton" data-a="courrier-copier">Copier le texte</button></span></div><textarea id="courrier" class="papier" aria-label="Texte du courrier" maxlength="20000" ${!S.ecrire && h`readonly`}>${d.courrier ?? l.texte}</textarea>`;
}

function rapport(d, r, S) {
  const pts = POINTS.filter(p => ['Alerte', 'À négocier'].includes(d.contrat.points[p.c]?.statut));
  return h`${!STATIQUE && h`<div class="barre sans-impression"><p>Le bouton Imprimer permet aussi d'enregistrer en PDF.</p><span class="actions"><button class="bouton contour" data-a="csv">Exporter en CSV</button><button class="bouton" data-a="imprimer">Imprimer</button></span></div>`}
  <article class="papier"><header><h1>Audit de contrat transporteur</h1><p>${d.societe || 'Entreprise à renseigner'}${d.donneur && ` · Donneur d'ordre : ${d.donneur}`}<br>${d.titre}, ${dateFr(Date.now())}. Document confidentiel.</p></header>
  ${verdict(d, r)}${r.verdict !== 'incomplet' && h`${chiffres(r)}${tableau(d, r)}${LECTURE}<h2>Coûts mensuels : ${euro(r.total.cout)}</h2>${couts(r)}${revision(r)}`}
  <h2>Contrat</h2>${pts.length ? h`<ul class="leviers">${pts.map(p => h`<li><b>${p.l}</b> (${d.contrat.points[p.c].statut.toLowerCase()}). ${d.contrat.points[p.c].note}</li>`)}</ul>` : h`<p>Aucun point signalé.</p>`}
  <p class="limite">Estimation mensuelle HT établie à partir des données fournies. La remise au palier est calculée sur une journée moyenne. Ce document n'est ni un avis juridique ni une attestation comptable.</p></article>`;
}

export function csv(d, r) {
  const u = UNITES[d.unite], t = s => { s = String(s); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; }, n = v => v === null ? '' : String(Math.round(v * 1e6) / 1e6).replace('.', ',');
  const L = [[t('Donnée'), ...d.tournees.map((x, i) => t(nomT(x, i)))], ...CHAMPS.map(c => [t(c.l.replace(/\{(\w+)\}/g, (_, k) => u[k])), ...d.tournees.map(x => n(x[c.c]))]),
    ...[['Recettes actuelles', 'actuel'], ['Recettes avec l\'offre', 'offre'], ['Coût total', 'cout'], ['Résultat actuel', 'resultatActuel'], ['Résultat avec l\'offre', 'resultatOffre'], ['Prix de maintien', 'maintien'], ['Prix plancher', 'plancher'], ['Prix cible', 'cible'], ['Prix à demander', 'demander']].map(([l, k]) => [t(l), ...r.tournees.map(x => n(x[k]))])];
  return '\ufeff' + L.map(x => x.join(';')).join('\r\n');
}

const ROLES = { proprietaire: 'Propriétaire', membre: 'Membre', lecteur: 'Lecture seule' };
export function compte(s, eq) {
  const p = s.utilisateur.role === 'proprietaire', a = s.abonnement;
  const etat = a.statut === 'active' || a.statut === 'trialing' ? `Abonnement actif${a.periodeFin ? `, période en cours jusqu'au ${dateFr(a.periodeFin)}` : ''}.` : a.statut === 'past_due' ? 'Paiement en échec : mettez la carte à jour.' : a.essaiFin > Date.now() ? `Essai jusqu'au ${dateFr(a.essaiFin)}.` : 'Essai terminé. Vos dossiers restent consultables.';
  return h`<div class="large compte"><div class="titre"><h1>Compte</h1><button class="bouton contour" data-a="deconnecter">Se déconnecter</button></div>
  <section><h2>Abonnement</h2><p>${etat} Tarif : ${a.tarif}.</p>${p ? h`<p class="actions">${a.paiement && !['active', 'trialing', 'past_due'].includes(a.statut) && h`<button class="bouton" data-a="abonner">S'abonner</button>`}${a.gerable && a.paiement && h`<button class="bouton contour" data-a="portail">Carte, factures, résiliation</button>`}</p>${!a.paiement && h`<p class="note">Le paiement en ligne n'est pas encore ouvert.${a.contact && ` Écrivez à ${a.contact}.`}</p>`}` : h`<p>Le propriétaire du compte gère l'abonnement.</p>`}</section>
  <section><h2>Équipe</h2><ul class="membres">${eq.membres.map(m => h`<li><span><b>${m.nom}</b><small>${m.email}</small></span><span>${ROLES[m.role]}</span>${p && m.id !== s.utilisateur.id && h`<button class="bouton contour" data-a="retirer-membre" data-i="${m.id}" data-n="${m.nom}">Retirer</button>`}</li>`)}${eq.invitations.map(i => h`<li><span><b>${i.email}</b><small>Invitation valable jusqu'au ${dateFr(i.expire)}</small></span><span>${ROLES[i.role]}</span><button class="bouton contour" data-a="retirer-invitation" data-i="${i.id}">Annuler</button></li>`)}</ul>
  ${p && h`<form data-f="inviter" class="ligne"><div><label for="i-email">Inviter par e-mail</label><input id="i-email" name="email" type="email" required></div><div><label for="i-role">Accès</label><select id="i-role" name="role"><option value="membre">Membre</option><option value="lecteur">Lecture seule</option></select></div><button class="bouton">Inviter</button></form><div id="lien"></div>`}</section>
  <section><h2>Coordonnées</h2><form data-f="compte" class="ligne"><div><label for="k-nom">Votre nom</label><input id="k-nom" name="nom" required maxlength="120" value="${s.utilisateur.nom}"></div>${p && h`<div><label for="k-ent">Entreprise</label><input id="k-ent" name="entreprise" required maxlength="120" value="${s.entreprise}"></div>`}<button class="bouton">Enregistrer</button></form></section>
  <section><h2>Mot de passe</h2><form data-f="motdepasse" class="ligne"><div><label for="m-a">Actuel</label><input id="m-a" name="actuel" type="password" autocomplete="current-password" required></div><div><label for="m-n">Nouveau (10 caractères minimum)</label><input id="m-n" name="nouveau" type="password" autocomplete="new-password" minlength="10" required></div><button class="bouton">Changer</button></form></section>
  ${p && h`<section><h2>Données</h2><p>L'export contient tous les dossiers et la liste de l'équipe, au format JSON.</p><p class="actions"><a class="bouton contour" href="/api/compte/export">Exporter mes données</a><button class="bouton danger" data-a="supprimer-compte">Supprimer le compte</button></p></section>`}</div>`;
}
