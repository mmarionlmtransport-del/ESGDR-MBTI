import { h } from '../public/js/html.js';
import { MARQUE } from '../public/js/marque.js';

const logo = h`<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#ffc914"/><path d="M6 21h20M9 21v-5M16 21V9M23 21v-5" stroke="#10213f" stroke-width="3" stroke-linecap="round" fill="none"/></svg>`;
const tete = (titre, desc, base = '/') => h`<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${titre}</title>${desc && h`<meta name="description" content="${desc}">`}<link rel="icon" href="${base}img/icone.svg" type="image/svg+xml"><link rel="stylesheet" href="${base}css/style.css">`;
const page = (corps, titre, desc) => String(h`<!DOCTYPE html><html lang="fr"><head>${tete(titre, desc)}</head><body class="public">${corps}</body></html>`);

// Coquille de l'application. base relative : la démonstration se publie aussi hors du serveur.
export const coquille = ({ demo = false, base = '/', tete: plus = '', statique = false } = {}) => String(h`<!DOCTYPE html><html lang="fr"><head>${tete(demo ? `${MARQUE}, démonstration` : MARQUE, '', base)}${plus}</head><body class="app" data-mode="${demo ? 'demo' : 'compte'}" ${statique && h`data-statique="1"`}><div id="app"><p class="attente">Chargement…</p></div><div id="toast" role="status" aria-live="polite"></div><dialog id="dialogue"></dialog><noscript>Activez JavaScript pour utiliser ${MARQUE}.</noscript><script type="module" src="${base}js/app.js"></script></body></html>`);

export function pages(config) {
  const e = config.editeur, a = v => v || h`<mark>à compléter avant mise en vente</mark>`;
  const nav = h`<header class="bandeau"><div class="large"><a class="marque" href="/">${logo}${MARQUE}</a><nav><a href="/demo">Démonstration</a><a href="/#tarif">Tarif</a><a href="/connexion">Se connecter</a><a class="bouton jaune" href="/inscription">Essayer</a></nav></div></header>`;
  const pied = h`<footer><div class="large"><span>${MARQUE}</span><nav><a href="/mentions-legales">Mentions légales</a><a href="/cgv">Conditions générales</a><a href="/confidentialite">Confidentialité</a>${e.email && h`<a href="mailto:${e.email}">${e.email}</a>`}</nav></div></footer>`;
  const champ = (n, l, type, auto, aide, plus) => h`<label for="f-${n}">${l}</label><input id="f-${n}" name="${n}" type="${type}" autocomplete="${auto}" required ${type === 'password' && auto === 'new-password' && h`minlength="10"`} ${plus}>${aide && h`<small>${aide}</small>`}`;
  const cgv = h`<label class="case"><input type="checkbox" name="cgv" id="f-cgv" required><span>J'accepte les <a href="/cgv" target="_blank">conditions générales</a> et la <a href="/confidentialite" target="_blank">politique de confidentialité</a>.</span></label>`;
  const acces = (titre, intro, attr, champs, bouton, bas) => page(h`${nav}<main class="acces"><div class="carte"><h1>${titre}</h1>${intro}<p id="message" role="alert" hidden></p><form ${attr}>${champs}<button class="bouton" type="submit">${bouton}</button></form>${bas && h`<p class="bas">${bas}</p>`}</div></main>${pied}<script type="module" src="/js/acces.js"></script>`, `${titre} | ${MARQUE}`);
  const legal = (titre, corps) => page(h`${nav}<main class="texte"><h1>${titre}</h1>${corps}</main>${pied}`, `${titre} | ${MARQUE}`);

  const accueil = page(h`${nav}
<main>
<section class="hero"><div class="large">
  <div><h1>Avant de signer ce tarif, sachez ce qu'il vous rapporte</h1>
  <p>${MARQUE} calcule la rentabilité de chaque tournée, le prix à demander et les points du contrat à renégocier. Pour les TPE et PME du transport.</p>
  <p class="actions"><a class="bouton jaune" href="/inscription">Essayer ${config.essaiJours} jours</a><a class="bouton contour" href="/demo">Ouvrir la démonstration</a></p></div>
  <form id="calculette" class="carte"><h2>Votre prix plancher</h2>
    <div class="trois"><div><label for="c-volume">Volume par mois</label><input id="c-volume" inputmode="decimal" value="1 700"></div><div><label for="c-cout">Coûts par mois (€ HT)</label><input id="c-cout" inputmode="decimal" value="4 895"></div><div><label for="c-prix">Prix proposé (€ HT)</label><input id="c-prix" inputmode="decimal" value="2,20"></div></div>
    <div id="c-regle"></div><p id="c-verdict" aria-live="polite"></p><small>Colis, palettes, kilomètres ou tours : l'unité est la vôtre. Calcul fait dans votre navigateur.</small>
  </form>
</div></section>
<section class="apercu"><div class="large"><h2>Une tournée qui perd de l'argent se voit tout de suite</h2><p>Le total peut être bon et cacher une tournée à perte. Chaque tournée a son résultat, son prix plancher et son prix à demander.</p><img src="/img/synthese.webp" width="1280" height="860" alt="Écran de synthèse d'un dossier : résultat mensuel, règle des prix et résultat par tournée" loading="lazy"></div></section>
<section><div class="large trois-blocs">
  <div><h3>Chiffrer</h3><p>Recettes, remises au palier, chauffeurs, véhicule, gazole, entretien, frais généraux. Au colis, à la palette, au kilomètre, au tour, à la tonne ou à l'heure.</p></div>
  <div><h3>Négocier</h3><p>Vous voyez au centime près la hausse qui équilibre le contrat. Le courrier au donneur d'ordre se rédige à partir du dossier, sans dévoiler vos coûts.</p></div>
  <div><h3>Contrôler le contrat</h3><p>17 points à relever : révision carburant, délai de paiement, préavis, pénalités, litiges déduits. Avec l'article de loi quand il existe.</p></div>
</div></section>
<section class="tarif" id="tarif"><div class="large"><div><h2>Un seul tarif, toute l'entreprise</h2><p class="montant">${config.tarif}</p></div><ul><li>Dossiers et utilisateurs compris, avec accès en lecture pour votre comptable</li><li>${config.essaiJours} jours d'essai, sans carte bancaire</li><li>Sans engagement : résiliation en ligne</li><li>Vos données s'exportent à tout moment</li></ul><a class="bouton jaune" href="/inscription">Créer mon compte</a></div></section>
<section><div class="large faq"><h2>Questions fréquentes</h2>
  <details><summary>Est-ce un avis juridique ?</summary><p>Non. L'outil relève des points et cite les articles du contrat type de sous-traitance. Un point en alerte se soumet à un avocat.</p></details>
  <details><summary>Qui voit mes chiffres ?</summary><p>Les personnes que vous invitez dans votre espace. Chaque entreprise a un espace séparé.</p></details>
  <details><summary>Que se passe-t-il après l'essai ?</summary><p>Vos dossiers restent consultables et exportables. Il faut un abonnement pour les modifier.</p></details>
  <details><summary>Faut-il installer quelque chose ?</summary><p>Non, l'application s'ouvre dans le navigateur, sur ordinateur et sur téléphone.</p></details>
</div></section>
</main>${pied}<script type="module" src="/js/accueil.js"></script>`, `${MARQUE} : rentabilité des contrats de transport`, 'Calculez la rentabilité de chaque tournée, le prix plancher et le prix à demander à votre donneur d\'ordre. Pour les TPE et PME du transport.');

  return {
    '/': accueil,
    '/app': coquille(), '/demo': coquille({ demo: true }),
    '/connexion': acces('Se connecter', '', h`data-api="/api/connexion"`, h`${champ('email', 'Adresse e-mail', 'email', 'username')}${champ('motdepasse', 'Mot de passe', 'password', 'current-password')}`, 'Se connecter', h`<a href="/oubli">Mot de passe oublié</a> · <a href="/inscription">Créer un compte</a>`),
    '/inscription': acces(`Essayer ${config.essaiJours} jours`, h`<p>Sans carte bancaire.</p>`, h`data-api="/api/inscription"`, h`${champ('entreprise', 'Entreprise', 'text', 'organization')}${champ('nom', 'Votre nom', 'text', 'name')}${champ('email', 'Adresse e-mail', 'email', 'username')}${champ('motdepasse', 'Mot de passe', 'password', 'new-password', '10 caractères minimum')}${cgv}`, 'Créer mon compte', h`Déjà un compte ? <a href="/connexion">Se connecter</a>`),
    '/oubli': acces('Mot de passe oublié', h`<p>Indiquez l'adresse de votre compte. Vous recevrez un lien valable une heure.</p>`, h`data-api="/api/oubli" data-fin="Si un compte existe avec cette adresse, un lien vient d'être envoyé."`, champ('email', 'Adresse e-mail', 'email', 'username'), 'Recevoir le lien', h`<a href="/connexion">Retour à la connexion</a>`),
    '/reinitialiser': acces('Nouveau mot de passe', '', h`data-api="/api/reinitialiser" data-jeton`, champ('motdepasse', 'Nouveau mot de passe', 'password', 'new-password', '10 caractères minimum'), 'Enregistrer', h`<a href="/oubli">Demander un autre lien</a>`),
    '/invitation': acces('Rejoindre l\'équipe', h`<p id="invite"></p>`, h`data-api="/api/invitation/accepter" data-jeton="invitation"`, h`${champ('nom', 'Votre nom', 'text', 'name')}${champ('motdepasse', 'Mot de passe', 'password', 'new-password', '10 caractères minimum')}${cgv}`, 'Créer mon accès'),
    '/mentions-legales': legal('Mentions légales', h`<h2>Éditeur</h2><p>${a(e.nom)}<br>${a(e.adresse)}<br>SIREN : ${a(e.siren)}<br>Responsable de la publication : ${a(e.responsable)}<br>Contact : ${a(e.email)}</p><h2>Hébergeur</h2><p>${a(e.hebergeur)}</p><h2>Police de caractères</h2><p>Overpass, sous licence SIL Open Font License 1.1.</p>`),
    '/confidentialite': legal('Politique de confidentialité', h`<p>Responsable du traitement : ${a(e.nom)}, ${a(e.email)}.</p>
<h2>Données traitées</h2><p>Compte : nom, adresse e-mail, mot de passe haché, entreprise, rôle. Dossiers : les chiffres et notes que vous saisissez. N'y inscrivez pas le nom de vos salariés. Paiement : traité par Stripe ; nous ne recevons pas le numéro de carte.</p>
<h2>Finalités et bases légales</h2><p>Fournir le service et la facturation (exécution du contrat), protéger les comptes (intérêt légitime), conserver les pièces comptables (obligation légale).</p>
<h2>Destinataires</h2><p>Les membres de votre espace, et nos prestataires d'hébergement (${a(e.hebergeur)}), d'envoi de courriels et de paiement (Stripe). Vos données ne sont ni vendues ni utilisées pour de la publicité.</p>
<h2>Durées</h2><p>Un dossier supprimé est effacé définitivement après 30 jours. La suppression du compte efface aussitôt l'espace et ses dossiers ; les sauvegardes expirent ensuite. Les factures sont conservées 10 ans.</p>
<h2>Cookies</h2><p>Un seul cookie, nécessaire à la connexion. Aucune mesure d'audience, aucun traceur publicitaire. La démonstration garde ses données dans votre navigateur.</p>
<h2>Vos droits</h2><p>Accès, rectification, effacement, limitation, opposition et portabilité : depuis la page Compte ou par e-mail. Vous pouvez saisir la CNIL (cnil.fr).</p>`),
    '/cgv': legal('Conditions générales', h`<p class="note">Modèle de départ, à faire relire par un avocat avant la première vente.</p>
<h2>1. Objet</h2><p>${MARQUE}, édité par ${a(e.nom)}, est un service en ligne d'aide au calcul de rentabilité et à la préparation de négociations tarifaires, réservé aux professionnels.</p>
<h2>2. Essai et abonnement</h2><p>L'essai dure ${config.essaiJours} jours, sans paiement. L'abonnement coûte ${config.tarif}, payable d'avance par carte, et se renouvelle par tacite reconduction à chaque échéance. Il se résilie en ligne à tout moment, avec effet à la fin de la période payée. Tout changement de prix est annoncé au moins 30 jours avant.</p>
<h2>3. Retard de paiement</h2><p>En cas de retard, des pénalités égales à trois fois le taux d'intérêt légal et une indemnité de recouvrement de 40 € sont dues.</p>
<h2>4. Nature des résultats</h2><p>Les résultats dépendent des données saisies. Ils constituent une estimation et ne remplacent ni un expert-comptable ni un avocat. Le client reste seul décisionnaire de la signature de ses contrats.</p>
<h2>5. Données</h2><p>Le client reste propriétaire de ses données et peut les exporter à tout moment. L'éditeur les traite pour fournir le service, selon la politique de confidentialité.</p>
<h2>6. Disponibilité et responsabilité</h2><p>L'éditeur met en œuvre des moyens raisonnables pour assurer l'accès au service. Sa responsabilité, limitée aux dommages directs, est plafonnée aux sommes payées par le client sur les 12 derniers mois.</p>
<h2>7. Droit applicable</h2><p>Droit français. À défaut d'accord amiable, tribunal de commerce du siège de l'éditeur.</p>`),
    introuvable: page(h`${nav}<main class="texte"><h1>Page introuvable</h1><p><a href="/">Revenir à l'accueil</a></p></main>${pied}`, `Page introuvable | ${MARQUE}`),
  };
}
