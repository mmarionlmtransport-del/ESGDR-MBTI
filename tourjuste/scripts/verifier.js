// Dit ce qui manque avant d'ouvrir à la vente. Usage : npm run verifier
const e = process.env, manque = [];
const il = (ok, m) => { if (!ok) manque.push(m); };
il(e.NODE_ENV === 'production', 'NODE_ENV=production');
il(/^https:\/\//.test(e.APP_URL || ''), 'APP_URL : adresse https du site');
il(e.SMTP_URL && e.MAIL_FROM, 'SMTP_URL et MAIL_FROM : envoi des courriels');
il(/^(sk|rk)_live_/.test(e.STRIPE_SECRET_KEY || ''), 'STRIPE_SECRET_KEY : clé Stripe réelle (live)');
il(e.STRIPE_PRICE_ID, 'STRIPE_PRICE_ID : tarif mensuel créé dans Stripe'); il(e.STRIPE_WEBHOOK_SECRET, 'STRIPE_WEBHOOK_SECRET');
il(e.TARIF_AFFICHE, 'TARIF_AFFICHE : identique au tarif Stripe');
for (const k of ['NOM', 'ADRESSE', 'SIREN', 'RESPONSABLE', 'EMAIL']) il(e[`EDITEUR_${k}`], `EDITEUR_${k} : mentions légales`);
il(e.HEBERGEUR, 'HEBERGEUR : mentions légales');
if (manque.length) { console.log(`À compléter avant la mise en vente :\n- ${manque.join('\n- ')}`); process.exitCode = 1; } else console.log('Configuration complète.');
