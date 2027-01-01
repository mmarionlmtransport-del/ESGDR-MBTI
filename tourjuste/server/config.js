import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const racine = join(dirname(fileURLToPath(import.meta.url)), '..');

export function lireConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  const port = Number(env.PORT || 3000);
  const url = (env.APP_URL || `http://localhost:${port}`).replace(/\/+$/, '');
  if (production && !/^https:\/\//.test(env.APP_URL || '')) throw new Error('En production, APP_URL doit être une adresse https://');
  const stripe = env.STRIPE_SECRET_KEY && env.STRIPE_PRICE_ID && env.STRIPE_WEBHOOK_SECRET
    ? { cle: env.STRIPE_SECRET_KEY, prix: env.STRIPE_PRICE_ID, secret: env.STRIPE_WEBHOOK_SECRET, taxe: env.STRIPE_TAX === '1', api: env.STRIPE_API_BASE || 'https://api.stripe.com' } : null;
  return {
    production, port, url, racine, stripe,
    base: env.DB_PATH || join(racine, 'data', 'tourjuste.db'),
    proxy: env.TRUST_PROXY === '1',
    smtp: env.SMTP_URL || null, expediteur: env.MAIL_FROM || 'no-reply@localhost',
    essaiJours: Number(env.ESSAI_JOURS || 14),
    tarif: env.TARIF_AFFICHE || '39 € HT par mois',
    editeur: { nom: env.EDITEUR_NOM, adresse: env.EDITEUR_ADRESSE, siren: env.EDITEUR_SIREN, responsable: env.EDITEUR_RESPONSABLE, email: env.EDITEUR_EMAIL, hebergeur: env.HEBERGEUR },
  };
}
