import { POINTS, UNITES } from './modele.js';
import { prix } from './html.js';

// Courrier au donneur d'ordre. Il ne cite ni les coûts ni la marge.
export function rediger(d, r, le = new Date()) {
  const u = UNITES[d.unite], st = d.relation === 'sous-traitance', long = s => new Date(`${s}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  const aDemander = r.actives.filter(t => t.volume > 0 && t.demander > t.prixOffre);
  const points = POINTS.filter(p => p.demande && (st || p.general) && p.c !== 'prix' && ['À négocier', 'Alerte'].includes(d.contrat.points[p.c]?.statut));
  const L = [d.societe || '[Votre entreprise]', '', `À l'attention de ${d.donneur || '[donneur d\'ordre]'}`, '', `Le ${le.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`, '',
    'Objet : révision des conditions tarifaires', '', 'Madame, Monsieur,', '',
    `Nous assurons pour vous des prestations de transport${d.contrat.debut ? ` depuis le ${long(d.contrat.debut)}` : ''}. Nous avons étudié vos conditions tarifaires et souhaitons les revoir avec vous.`, ''];
  if (st) L.push('Le contrat type de sous-traitance, applicable à défaut de clause écrite, prévoit que les prix peuvent être renégociés à la demande de l\'une des parties, et au moins chaque année à la date anniversaire (code des transports, annexe IX, article 8.2).', '');
  if (d.contrat.revision) L.push(`La dernière révision date du ${long(d.contrat.revision)}.`, '');
  if (aDemander.length) L.push('Nous vous demandons d\'appliquer les prix suivants, hors taxes :', ...aDemander.map(t => `- ${t.nom || 'Tournée'} : ${prix(t.demander)} par ${u.un}, au lieu de ${prix(t.prixOffre)} ;`).map((s, i, a) => i === a.length - 1 ? s.replace(/ ;$/, '.') : s), '');
  if (points.length) L.push(`${aDemander.length ? 'Nous demandons aussi' : 'Nous vous demandons'} :`, ...points.map((p, i) => `- ${p.demande}${i === points.length - 1 ? '.' : ' ;'}`), '');
  if (!points.some(p => p.c === 'carburant')) L.push('Nous rappelons que le prix du transport est révisé de plein droit selon la variation du coût du carburant (code des transports, articles L3222-1 et L3222-2).', '');
  L.push('Nous vous proposons d\'en parler lors d\'un rendez-vous dans les quinze jours. D\'ici là, les conditions actuelles continuent de s\'appliquer.', '', 'Nous vous prions d\'agréer, Madame, Monsieur, nos salutations distinguées.', '', '[Nom, qualité, signature]');
  return { texte: L.join('\n'), utile: aDemander.length > 0 || points.length > 0 };
}
