import nodemailer from 'nodemailer';
import { MARQUE } from '../public/js/marque.js';

export function courrielleur(config) {
  const t = config.smtp ? nodemailer.createTransport(config.smtp) : null;
  return {
    actif: !!t,
    async envoyer(a, sujet, texte) {
      // Sans SMTP, le message s'affiche dans la console en développement seulement : il contient un lien secret.
      if (!t) { if (!config.production) console.log(`\n[courriel non envoyé, SMTP_URL absent]\nÀ : ${a}\n${sujet}\n${texte}\n`); return false; }
      await t.sendMail({ from: { name: MARQUE, address: config.expediteur }, to: a, subject: sujet, text: texte });
      return true;
    },
  };
}
