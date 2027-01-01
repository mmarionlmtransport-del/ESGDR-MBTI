# TourJuste

Application web d'audit de contrat de transport pour TPE et PME. Elle calcule la rentabilité de chaque tournée, le prix plancher et le prix à demander, contrôle les points du contrat et rédige le courrier de renégociation.

Les calculs reprennent la feuille « Audit de contrat transporteur ». Les tests comparent les résultats aux siens.

## Lancer

```sh
npm ci
npm run dev      # http://localhost:3000, démonstration sur /demo
npm test         # calculs, comptes, droits, abonnement
npm run e2e      # parcours complet dans un navigateur (demande Playwright)
```

Node 22.13 ou plus. En développement, les courriels s'affichent dans la console.

## Mettre en vente

1. **Hébergement** : un serveur avec Docker, un disque persistant monté sur `/data` et un proxy HTTPS. Une seule instance, car la base est un fichier SQLite.
   ```sh
   docker build -t tourjuste .
   docker run -d --restart unless-stopped --env-file .env -p 127.0.0.1:3000:3000 -v tourjuste:/data tourjuste
   ```
2. **Configuration** : copier `.env.example` en `.env`. `npm run verifier` liste ce qui manque.
3. **Stripe** : créer un prix mensuel, activer le portail client, puis un webhook vers `https://<site>/stripe/webhook` pour `checkout.session.completed` et `customer.subscription.created`, `.updated`, `.deleted`. Faire un abonnement et une résiliation en mode test avant de passer en réel.
4. **Sauvegarde** : chaque nuit, `docker exec <conteneur> npm run sauvegarde`, puis copier le fichier hors du serveur. Pour restaurer : arrêter, remplacer `/data/tourjuste.db`, supprimer les fichiers `-wal` et `-shm`, redémarrer.
5. **Juridique** : faire relire les conditions générales (`server/pages.js`) par un avocat et retirer la mention « Modèle de départ ». Vérifier à l'INPI que le nom est libre ; il se change dans `public/js/marque.js`. Voir avec le comptable la TVA et la facturation électronique.

## Organisation

| Fichier | Rôle |
| --- | --- |
| `public/js/calcul.js` | Moteur de calcul, commun au navigateur et au serveur |
| `public/js/modele.js` | Champs, points du contrat et leurs articles, validation |
| `public/js/vues.js`, `app.js` | Écrans et interactions |
| `public/js/api.js` | Serveur, ou démonstration sans compte |
| `server/app.js` | Routes, droits, abonnement |
| `server/db.js` | Base et migrations |

Les articles ont été relus sur Légifrance le 1er janvier 2027 (annexe IX du code des transports). À relire à chaque évolution du texte.

## Limites connues

- La remise au palier est calculée sur une journée moyenne.
- La révision carburant est une estimation : les indices du CNR ne sont pas importés.
- L'adresse e-mail n'est pas vérifiée à l'inscription.
- Une personne appartient à une seule entreprise.
