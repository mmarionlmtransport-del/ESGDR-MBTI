import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculer, simuler, haussePour, preavis, centimeSup, recetteOffre } from '../public/js/calcul.js';
import { nouveauDossier, nouvelleTournee, valider } from '../public/js/modele.js';
import { exemple } from '../public/js/exemples.js';

const pres = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m ?? ''} ${a} ≠ ${b}`);

test('retrouve tous les résultats de la feuille d\'origine', () => {
  const r = calculer(exemple()), [a, b] = r.tournees;
  pres(a.actuel, 5510); pres(b.actuel, 4435); pres(r.total.actuel, 9945);
  pres(a.remiseOffre, 82.5); pres(b.remiseOffre, 0);
  pres(a.offre, 5127.5); pres(b.offre, 4110); pres(r.total.ecart, -707.5);
  pres(a.personnel, 2970); pres(a.vehicules, 804); pres(b.vehicules, 846);
  pres(a.carburant, 285.6); pres(b.carburant, 368.9); pres(a.autres, 710);
  pres(r.total.cout, 9664.5); pres(r.total.coutUnitaire, 2.478076923);
  pres(r.total.resultatActuel, 280.5); pres(r.total.resultatOffre, -427);
  pres(a.margeOffre, 0.0698000975); pres(r.total.margeOffre, -0.0462246279);
  assert.deepEqual([a.maintien, a.plancher, a.cible, a.demander], [2.39, 1.95, 2.19, 2.39]);
  assert.deepEqual([b.maintien, b.plancher, b.cible, b.demander], [2.4, 2.69, 3.03, 3.03]);
  pres(r.total.revision, 78.414);
  assert.equal(r.verdict, 'perte');
  assert.deepEqual(r.enPerte.map(t => t.nom), ['Tournée B']);
});

test('retrouve la table de négociation', () => {
  const attendu = [9237.5, 9405, 9572.5, 9740, 9907.5, 10075, 10242.5, 10410, 10572.5, 10718.75, 10865, 11011.25, 11157.5];
  attendu.forEach((v, i) => pres(simuler(exemple(), { hausse: i * 0.05 }).offre, v, `+${i * 5} c`));
});

test('la hausse minimale est exacte au centime', () => {
  const d = exemple(), r = calculer(d);
  for (const cible of [r.total.cout, r.total.actuel]) {
    const h = haussePour(d, cible);
    assert.ok(simuler(d, { hausse: h }).offre >= cible - 0.005);
    assert.ok(simuler(d, { hausse: h - 0.01 }).offre < cible);
  }
  assert.equal(haussePour(d, 0), 0);
  assert.equal(haussePour(nouveauDossier(), 100), null);
});

test('au prix plancher la tournée couvre ses coûts, un centime dessous non', () => {
  const d = exemple();
  calculer(d).tournees.forEach((r, i) => {
    assert.ok(recetteOffre(d.tournees[i], r.plancher) >= r.cout - 1e-6);
    assert.ok(recetteOffre(d.tournees[i], r.plancher - 0.01) < r.cout);
  });
});

test('ne conclut pas tant qu\'une donnée requise manque', () => {
  assert.equal(calculer(nouveauDossier()).verdict, 'incomplet');
  const d = exemple(); d.tournees[0].chauffeurs = null;
  assert.equal(calculer(d).verdict, 'incomplet');
  d.tournees[0].chauffeurs = 0;
  assert.notEqual(calculer(d).verdict, 'incomplet');
  const e = exemple(); e.tournees.push(nouvelleTournee('vide'));
  assert.equal(calculer(e).verdict, 'perte');
});

test('simulation : volume, gazole et palier', () => {
  const d = exemple(), base = simuler(d);
  pres(simuler(d, { sansPalier: true }).offre - base.offre, 82.5);
  pres(simuler(d, { gazole: 0.1 }).cout - base.cout, 65.45);
  assert.ok(simuler(d, { volume: -0.1 }).offre < base.offre);
});

test('préavis de l\'article 14.2, bornes comprises', () => {
  const le = new Date(2027, 0, 1);
  const cas = { '2026-07-01': '1 mois', '2026-06-30': '2 mois', '2026-01-01': '2 mois', '2025-12-31': '3 mois', '2024-01-01': '3 mois', '2023-12-31': '4 mois et 3 semaines', '2021-06-01': '4 mois et 5 semaines', '2010-01-01': '6 mois' };
  for (const [d, v] of Object.entries(cas)) assert.equal(preavis(d, le), v, d);
  assert.equal(preavis('', le), null); assert.equal(preavis('2028-01-01', le), null);
});

test('arrondi au centime supérieur sans bruit flottant', () => {
  assert.equal(centimeSup(2.39), 2.39); assert.equal(centimeSup(2.3900001), 2.39); assert.equal(centimeSup(2.3901), 2.4); assert.equal(centimeSup(0.1 + 0.2), 0.3);
});

test('la validation filtre les clés et refuse les nombres aberrants', () => {
  const d = exemple(); d.pirate = 1; d.tournees[0].pirate = 1; d.unite = '__proto__';
  const v = valider(d);
  assert.ok(!('pirate' in v) && !('pirate' in v.tournees[0])); assert.equal(v.unite, 'colis');
  for (const x of [-1, NaN, Infinity, '12', 1e12]) { const e = exemple(); e.tournees[0].volume = x; assert.throws(() => valider(e)); }
  const m = exemple(); m.tournees[0].margeVisee = 1; assert.throws(() => valider(m));
  assert.throws(() => valider(null)); assert.throws(() => valider({ tournees: [] }));
});

test('affichage et lecture des nombres en français', async () => {
  const { euro, euroSigne, pourcent, lireNombre } = await import('../public/js/html.js'), n = s => s.replace(/[\u00a0\u202f]/g, ' ');
  assert.equal(n(euro(-707.5)), '-708 €'); assert.equal(n(euro(410.5)), '411 €'); assert.equal(n(euro(-0.2)), '0 €'); assert.equal(n(euroSigne(-8490)), '-8 490 €'); assert.equal(n(pourcent(-0.0462246)), '-4,6 %');
  for (const [s, v] of [['1 700', 1700], ['2,35', 2.35], ['2.35 €', 2.35], ['1.700,50', 1700.5], ['', null], ['abc', undefined], ['-3', undefined], ['1,2,3', undefined]]) assert.equal(lireNombre(s), v, s);
  assert.equal(lireNombre('8,5 %', 'pct'), 0.085);
});
