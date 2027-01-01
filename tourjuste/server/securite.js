import { randomBytes, scrypt, timingSafeEqual, createHash, createHmac } from 'node:crypto';
import { promisify } from 'node:util';
const s = promisify(scrypt);
const P = { N: 2 ** 15, r: 8, p: 3, maxmem: 128 * 1024 * 1024 };

export const jeton = (octets = 32) => randomBytes(octets).toString('base64url');
export const empreinte = j => createHash('sha256').update(String(j)).digest('hex');
const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';
export const nouvelId = () => Array.from(randomBytes(16), b => ALPHABET[b % 32]).join('');

export async function hacher(mdp) {
  const sel = randomBytes(16);
  return `${sel.toString('base64')}:${(await s(mdp.normalize('NFKC'), sel, 32, P)).toString('base64')}`;
}
const LEURRE = await hacher(jeton());
// Sans compte, on calcule quand même : la durée ne dit pas si l'adresse existe.
export async function verifier(mdp, hash) {
  const [sel, attendu] = (hash || LEURRE).split(':').map(x => Buffer.from(x, 'base64'));
  return timingSafeEqual(await s(mdp.normalize('NFKC'), sel, 32, P), attendu) && !!hash;
}

export function limiteur() {
  const t = new Map();
  setInterval(() => { const n = Date.now(); for (const [k, v] of t) if (v.fin < n) t.delete(k); }, 6e4).unref();
  return (cle, max, ms) => {
    const n = Date.now(), v = t.get(cle);
    if (!v || v.fin < n) { t.set(cle, { nb: 1, fin: n + ms }); return true; }
    return ++v.nb <= max;
  };
}

export function signatureStripe(corps, entete, secret, le = Date.now()) {
  const parts = String(entete || '').split(',').map(x => x.split('='));
  const t = parts.find(p => p[0] === 't')?.[1];
  if (!t || Math.abs(le / 1000 - Number(t)) > 300) return false;
  const attendu = createHmac('sha256', secret).update(`${t}.`).update(corps).digest();
  return parts.some(([k, v]) => { if (k !== 'v1' || !/^[0-9a-f]{64}$/.test(v || '')) return false; return timingSafeEqual(Buffer.from(v, 'hex'), attendu); });
}
