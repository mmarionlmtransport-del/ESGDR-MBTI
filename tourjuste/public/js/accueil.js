import { h, poser, lireNombre, prix, euro } from './html.js';
import { regle } from './regle.js';
import { centimeSup } from './calcul.js';
const $ = id => document.getElementById(id);
function maj() {
  const [v, c, p] = ['volume', 'cout', 'prix'].map(i => lireNombre($(`c-${i}`).value));
  const ok = v > 0 && c > 0 && p > 0;
  $('c-verdict').className = '';
  if (!ok) { poser($('c-regle'), h``); $('c-verdict').textContent = 'Renseignez les trois valeurs pour voir le résultat.'; return; }
  const plancher = centimeSup(c / v), r = Math.round(v * p - c);
  poser($('c-regle'), regle({ plancher, offre: p, reperes: [{ l: 'Avec 8 % de marge', v: centimeSup(c / 0.92 / v), c: 'cible' }], un: 'unité' }));
  $('c-verdict').className = r < 0 ? 'perte' : 'ok';
  $('c-verdict').textContent = r < 0 ? `À ${prix(p)}, vous perdez ${euro(-r)} par mois.` : r === 0 ? `À ${prix(p)}, vous couvrez juste vos coûts.` : `À ${prix(p)}, il vous reste ${euro(r)} par mois.`;
}
for (const i of ['volume', 'cout', 'prix']) $(`c-${i}`).addEventListener('input', maj);
$('calculette').addEventListener('submit', e => e.preventDefault());
maj();
