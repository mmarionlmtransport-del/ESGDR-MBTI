// Gabarits : toute valeur insérée est échappée, sauf un autre gabarit.
class Html { constructor(s) { this.s = s; } toString() { return this.s; } }
export const echapper = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const val = v => v === null || v === undefined || v === false || v === true ? '' : Array.isArray(v) ? v.map(val).join('') : v instanceof Html ? v.s : echapper(v);
export const h = (p, ...v) => new Html(p.reduce((s, x, i) => s + val(v[i - 1]) + x));
export const poser = (el, gabarit) => { el.innerHTML = String(gabarit); };

const nf = (min, max) => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: min, maximumFractionDigits: max });
const e0 = nf(0, 0), e2 = nf(2, 2), e3 = nf(2, 3), p1 = nf(0, 1), libre = nf(0, 4);
const zero = x => Object.is(x, -0) ? 0 : x;
// Demi-unité arrondie en s'éloignant de zéro, comme dans un tableur : -707,5 → -708.
const rond = x => Math.sign(x) * Math.round(Math.abs(Math.round(x * 1e6) / 1e6));
export const euro = x => `${e0.format(zero(rond(x)))} €`;
export const euroSigne = x => `${rond(x) > 0 ? '+' : ''}${euro(x)}`;
export const prix = x => `${e2.format(x)} €`;
export const pourcent = x => `${p1.format(zero(rond(x * 1000) / 10))} %`;
export const nombre = x => libre.format(x);
export const afficher = (v, type) => v === null ? '' : type === 'pct' ? nombre(Math.round(v * 1e6) / 1e4) : type === 'montant' ? (Number.isInteger(v) ? e0 : e2).format(v) : type === 'fin' ? e3.format(v) : nombre(v);
// « 1 700 », « 2,35 », « 2.35 € », « 1.700,50 » → nombre. undefined si illisible.
export function lireNombre(s, type) {
  let t = s.replace(/[\s\u00a0\u202f€%]/g, '');
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  if (!/^\d*\.?\d+$|^\d+\.$/.test(t)) return undefined;
  const n = Number(t); return type === 'pct' ? Math.round(n * 1e6) / 1e8 : n;
}
export const dateFr = ms => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
