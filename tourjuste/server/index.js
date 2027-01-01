import { lireConfig } from './config.js';
import { ouvrir, purger } from './db.js';
import { courrielleur } from './courriel.js';
import { creerApp } from './app.js';

const config = lireConfig(), db = ouvrir(config.base), courrier = courrielleur(config);
purger(db); setInterval(() => purger(db), 36e5).unref();
if (config.production && !courrier.actif) console.warn('SMTP_URL absent : les mots de passe oubliés ne peuvent pas être réinitialisés.');
if (!config.stripe) console.warn('Stripe non configuré : les abonnements en ligne sont désactivés.');
const serveur = creerApp({ config, db, courrier }).listen(config.port, () => console.log(`Prêt sur ${config.url}`));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { serveur.close(() => { db.fermer(); process.exit(0); }); serveur.closeIdleConnections(); setTimeout(() => process.exit(0), 5000).unref(); });
