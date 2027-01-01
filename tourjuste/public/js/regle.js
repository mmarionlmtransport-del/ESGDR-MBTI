// Règle des prix : l'offre au-dessus, les prix repères dessous, la zone de perte hachurée.
import { h, prix } from './html.js';

export function regle({ plancher, offre, reperes, un }) {
  const tous = [plancher, offre, ...reperes.map(r => r.v)].filter(v => v > 0);
  if (!tous.length) return h``;
  const min = Math.min(...tous), max = Math.max(...tous), jeu = Math.max((max - min) * 0.22, max * 0.04), a = Math.max(0, min - jeu), b = max + jeu;
  const pos = v => Math.round((v - a) / (b - a) * 1000) / 10;
  // Deux repères proches passent sur deux étages : aucun libellé ne se chevauche.
  const etages = [];
  const places = [{ l: 'Plancher', v: plancher, c: 'plancher' }, ...reperes].filter(r => r.v > 0).sort((x, y) => x.v - y.v).map(r => {
    const x = pos(r.v), e = (i => i < 0 ? etages.length : i)(etages.findIndex(d => x - d >= 30)); etages[e] = x;
    return { ...r, x, e, cote: x < 16 ? 'g' : x > 84 ? 'd' : '' };
  });
  const x = pos(offre), perte = offre < plancher;
  return h`<div class="regle" style="--etages:${etages.length}" role="img" aria-label="Prix par ${un}. Offre ${prix(offre)}. ${places.map(p => `${p.l} ${prix(p.v)}`).join('. ')}.">
    <div class="r-offre ${perte && 'perte'} ${x < 16 ? 'g' : x > 84 ? 'd' : ''}" style="left:${x}%"><span>Offre <b>${prix(offre)}</b></span></div>
    <div class="r-barre"><i style="width:${pos(plancher)}%"></i></div>
    ${places.map(p => h`<div class="r-repere ${p.c} ${p.cote}" style="left:${p.x}%;--e:${p.e}"><span>${p.l}<b>${prix(p.v)}</b></span></div>`)}
  </div>`;
}
