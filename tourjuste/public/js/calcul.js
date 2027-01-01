// Moteur de calcul. Mêmes formules que la feuille « Audit de contrat transporteur ».
// Tout est HT et mensuel. Une donnée vide (null) compte pour 0, mais bloque la conclusion si elle est requise.
import { CHAMPS, POINTS } from './modele.js';

const n = v => v ?? 0;
const somme = (l, f) => l.reduce((s, x) => s + f(x), 0);
// ROUNDUP(ROUND(x;6);2)
export const centimeSup = x => Math.ceil(Math.round(x * 1e6) / 1e4) / 100;

// Remise consentie sur la part du CA qui dépasse palier × routes × jours.
export const remise = (ca, palier, taux, t) => n(palier) > 0 ? Math.max(0, ca - palier * n(t.routes) * n(t.jours)) * n(taux) : 0;

export const recetteOffre = (t, prix = n(t.prixOffre)) => {
  const ca = n(t.volume) * prix;
  return ca - remise(ca, t.palierOffre, t.tauxOffre, t) + n(t.qualiteOffre) + n(t.autresOffre) - n(t.retenuesOffre);
};

// Prix unitaire qui donne la recette voulue aux conditions de l'offre (remise comprise).
export function prixPour(recette, t) {
  if (!(n(t.volume) > 0)) return 0;
  const net = recette - n(t.qualiteOffre) - n(t.autresOffre) + n(t.retenuesOffre);
  const seuil = n(t.palierOffre) * n(t.routes) * n(t.jours);
  const brut = !n(t.palierOffre) || !n(t.tauxOffre) || net <= seuil ? net : seuil + (net - seuil) / (1 - t.tauxOffre);
  return centimeSup(Math.max(0, brut) / t.volume);
}

export const estVide = t => CHAMPS.every(c => t[c.c] === null);
export const manquants = t => CHAMPS.filter(c => c.requis && (t[c.c] === null || (c.c === 'volume' && t.volume === 0)));

export function calculerTournee(t) {
  const caActuel = n(t.volume) * n(t.prixActuel), remiseActuel = remise(caActuel, t.palierActuel, t.tauxActuel, t);
  const actuel = caActuel - remiseActuel + n(t.qualiteActuel) + n(t.autresActuel) - n(t.retenuesActuel);
  const caOffre = n(t.volume) * n(t.prixOffre), remiseOffre = remise(caOffre, t.palierOffre, t.tauxOffre, t);
  const offre = recetteOffre(t);
  const personnel = n(t.chauffeurs) * (1 + n(t.remplacements));
  const vehicules = n(t.vehicules) + n(t.assurances) + n(t.km) * n(t.entretienKm);
  const carburant = n(t.km) * n(t.conso) / 100 * n(t.prixGazole);
  const autres = n(t.litiges) + n(t.fraisGeneraux) + n(t.dirigeant);
  const cout = personnel + vehicules + carburant + autres;
  const maintien = prixPour(actuel, t), plancher = prixPour(cout, t), cible = prixPour(cout / (1 - n(t.margeVisee)), t);
  const variationGazole = n(t.gazoleRef) > 0 && t.prixGazole !== null ? t.prixGazole / t.gazoleRef - 1 : 0;
  return {
    nom: t.nom, volume: n(t.volume), caActuel, remiseActuel, actuel, caOffre, remiseOffre, offre, ecart: offre - actuel,
    personnel, vehicules, carburant, autres, cout, coutUnitaire: n(t.volume) > 0 ? cout / t.volume : 0,
    resultatActuel: actuel - cout, resultatOffre: offre - cout, margeOffre: offre > 0 ? (offre - cout) / offre : 0,
    prixActuel: n(t.prixActuel), prixOffre: n(t.prixOffre), maintien, plancher, cible, demander: Math.max(maintien, cible),
    variationGazole, revision: caActuel * n(t.partCarburant) * variationGazole,
    vide: estVide(t), manquants: manquants(t),
  };
}

export function calculer(d) {
  const tournees = d.tournees.map(calculerTournee), actives = tournees.filter(t => !t.vide);
  const total = {};
  for (const k of ['volume', 'caActuel', 'remiseActuel', 'actuel', 'caOffre', 'remiseOffre', 'offre', 'ecart', 'personnel', 'vehicules', 'carburant', 'autres', 'cout', 'resultatActuel', 'resultatOffre', 'revision'])
    total[k] = somme(tournees, t => t[k]);
  total.coutUnitaire = total.volume > 0 ? total.cout / total.volume : 0;
  total.margeOffre = total.offre > 0 ? total.resultatOffre / total.offre : 0;
  const nbManquants = somme(actives, t => t.manquants.length);
  const complet = actives.length > 0 && nbManquants === 0;
  const verdict = !complet ? 'incomplet' : lire(total.resultatOffre, total.ecart);
  const points = d.contrat?.points ?? {};
  return { tournees, actives, total, complet, nbManquants, verdict,
    enPerte: complet ? actives.filter(t => centimes(t.resultatOffre) < 0) : [],
    alertes: POINTS.filter(p => points[p.c]?.statut === 'Alerte').length,
    aNegocier: POINTS.filter(p => points[p.c]?.statut === 'À négocier').length };
}
const centimes = x => Math.round(x * 100);
export const lire = (resultat, ecart) => centimes(resultat) < 0 ? 'perte' : centimes(ecart) < 0 ? 'moins' : 'ok';

// Simulation : hausse en € par unité, volume et gazole en variation, palier supprimé ou non.
// Les coûts autres que le carburant ne bougent pas avec le volume.
export function simuler(d, { hausse = 0, volume = 0, gazole = 0, sansPalier = false } = {}) {
  const base = calculer(d);
  let offre = 0, cout = 0;
  for (const t of d.tournees) {
    const s = { ...t, volume: n(t.volume) * (1 + volume), prixGazole: n(t.prixGazole) * (1 + gazole), palierOffre: sansPalier ? 0 : t.palierOffre };
    offre += recetteOffre(s, n(t.prixOffre) + hausse);
    cout += calculerTournee(s).cout;
  }
  const resultat = offre - cout, ecart = offre - base.total.actuel;
  return { offre, cout, resultat, ecart, marge: offre > 0 ? resultat / offre : 0, verdict: base.complet ? lire(resultat, ecart) : 'incomplet' };
}

// Plus petite hausse uniforme, au centime, qui atteint la recette visée. null si rien n'est facturé.
export function haussePour(d, recette, options = {}) {
  const atteint = c => centimes(simuler(d, { ...options, hausse: c / 100 }).offre) >= centimes(recette);
  if (!d.tournees.some(t => n(t.volume) > 0)) return null;
  let haut = 1;
  while (!atteint(haut)) { haut *= 2; if (haut > 1e9) return null; }
  let bas = -1;
  while (haut - bas > 1) { const m = Math.floor((haut + bas) / 2); if (atteint(m)) haut = m; else bas = m; }
  return haut / 100;
}

const jour = s => { const [a, m, j] = s.split('-').map(Number); return new Date(a, m - 1, j); };
const plusMois = (d, m) => { const r = new Date(d.getFullYear(), d.getMonth() + m, 1); r.setDate(Math.min(d.getDate(), new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate())); return r; };

// Préavis de l'article 14.2 du contrat type de sous-traitance.
export function preavis(debut, le = new Date()) {
  if (!debut) return null;
  const d = jour(debut), a = new Date(le.getFullYear(), le.getMonth(), le.getDate());
  if (d > a) return null;
  if (a <= plusMois(d, 6)) return '1 mois';
  if (a <= plusMois(d, 12)) return '2 mois';
  if (a <= plusMois(d, 36)) return '3 mois';
  let ans = 3;
  while (plusMois(d, (ans + 1) * 12) <= a) ans++;
  return ans >= 9 ? '6 mois' : `4 mois et ${ans} semaines`;
}
export const revisionDepassee = (date, le = new Date()) => !!date && plusMois(jour(date), 12) <= le;

// Ligne de la liste des dossiers.
export function resumer({ id, version, maj, donnees: d }) {
  const r = calculer(d);
  return { id, version, maj, titre: d.titre, societe: d.societe, donneur: d.donneur, etat: d.etat, tournees: d.tournees.length, verdict: r.verdict, resultat: r.total.resultatOffre, ecart: r.total.ecart, alertes: r.alertes, aNegocier: r.aNegocier };
}
