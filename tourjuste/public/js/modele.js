// Modèle de données d'un dossier, partagé par le navigateur et le serveur.

export const UNITES = {
  colis: { un: 'colis', des: 'colis', nom: 'Colis' },
  palette: { un: 'palette', des: 'palettes', nom: 'Palette' },
  km: { un: 'km', des: 'km', nom: 'Kilomètre' },
  tour: { un: 'tour', des: 'tours', nom: 'Tour ou forfait journalier' },
  position: { un: 'position', des: 'positions', nom: 'Position' },
  tonne: { un: 'tonne', des: 'tonnes', nom: 'Tonne' },
  heure: { un: 'heure', des: 'heures', nom: 'Heure' },
};

export const RELATIONS = {
  'sous-traitance': 'Sous-traitance (donneur d\'ordre transporteur ou messager)',
  direct: 'Client direct (chargeur)',
};

export const ETATS = { en_cours: 'En négociation', signe: 'Signé', refuse: 'Refusé' };

// type : montant (€), fin (€ à 3 décimales), pct (fraction), nombre
// requis : sans cette donnée, aucune conclusion n'est affichée
export const GROUPES = [
  { titre: 'Activité', champs: [
    { c: 'jours', l: 'Jours travaillés par mois', type: 'nombre', max: 31, requis: true, aide: 'Relevé d\'activité' },
    { c: 'routes', l: 'Nombre de routes par jour', type: 'nombre', max: 1000, requis: true, aide: 'Sert au calcul du palier de remise' },
    { c: 'volume', l: 'Volume facturé par mois ({des})', type: 'nombre', max: 1e8, requis: true, aide: 'Moyenne sur 3 mois minimum, hors pic de fin d\'année' },
  ] },
  { titre: 'Tarif actuel', champs: [
    { c: 'prixActuel', l: 'Prix moyen par {un}', type: 'fin', max: 1e5, requis: true, aide: 'Chiffre d\'affaires divisé par le volume si vous avez une grille' },
    { c: 'qualiteActuel', l: 'Supplément qualité', type: 'montant', aide: 'Montant réellement payé' },
    { c: 'autresActuel', l: 'Autres recettes', type: 'montant', aide: 'Relais, instances, collectes, attentes facturées' },
    { c: 'retenuesActuel', l: 'Retenues et plafonds', type: 'montant', aide: 'En positif. 0 si le prix moyen est déjà net de retenue' },
    { c: 'palierActuel', l: 'Palier de remise par route et par jour', type: 'montant', aide: '0 si le contrat n\'en prévoit pas' },
    { c: 'tauxActuel', l: 'Taux de remise au-delà du palier', type: 'pct', max: 0.95 },
  ] },
  { titre: 'Offre du donneur d\'ordre', champs: [
    { c: 'prixOffre', l: 'Prix proposé par {un}', type: 'fin', max: 1e5, requis: true, aide: 'Sans nouvelle offre : recopiez le tarif actuel' },
    { c: 'qualiteOffre', l: 'Supplément qualité estimé', type: 'montant', aide: 'Avec vos taux de qualité réels, pas le maximum' },
    { c: 'autresOffre', l: 'Autres recettes', type: 'montant' },
    { c: 'retenuesOffre', l: 'Retenues et plafonds', type: 'montant', aide: 'En positif' },
    { c: 'palierOffre', l: 'Palier de remise par route et par jour', type: 'montant', aide: '0 si l\'offre n\'en prévoit pas' },
    { c: 'tauxOffre', l: 'Taux de remise au-delà du palier', type: 'pct', max: 0.95 },
  ] },
  { titre: 'Coûts mensuels', champs: [
    { c: 'chauffeurs', l: 'Coût employeur des chauffeurs', type: 'montant', requis: true, aide: 'Brut + charges patronales. 0 si vous conduisez seul : indiquez votre rémunération plus bas' },
    { c: 'remplacements', l: 'Congés et remplacements', type: 'pct', max: 1, aide: 'En % du coût employeur' },
    { c: 'vehicules', l: 'Véhicules : loyer ou amortissement', type: 'montant', requis: true, aide: 'Même payé, un véhicule s\'use : comptez son remplacement' },
    { c: 'assurances', l: 'Assurances', type: 'montant', aide: 'Véhicule, RC pro, marchandises' },
    { c: 'km', l: 'Kilomètres par mois', type: 'nombre', max: 1e7, requis: true, aide: 'Relevé de compteur' },
    { c: 'conso', l: 'Consommation (L/100 km)', type: 'nombre', max: 100, requis: true, aide: 'Factures de carburant' },
    { c: 'prixGazole', l: 'Prix du gazole HT par litre', type: 'fin', max: 20, requis: true, aide: 'Dernière facture' },
    { c: 'entretienKm', l: 'Entretien et pneus par km', type: 'fin', max: 20, aide: 'Factures des 12 derniers mois divisées par les km' },
    { c: 'litiges', l: 'Pénalités et litiges', type: 'montant', aide: 'Moyenne des 3 à 6 derniers mois' },
    { c: 'fraisGeneraux', l: 'Péages et frais généraux', type: 'montant', aide: 'Péages, comptable, téléphone, banque, CFE, répartis par tournée' },
    { c: 'dirigeant', l: 'Rémunération du dirigeant', type: 'montant', aide: 'Part affectée à la tournée' },
  ] },
  { titre: 'Objectif et carburant', champs: [
    { c: 'margeVisee', l: 'Marge visée sur le chiffre d\'affaires', type: 'pct', max: 0.9 },
    { c: 'partCarburant', l: 'Part carburant dans le prix', type: 'pct', max: 1, aide: 'Celle du contrat. S\'il n\'en dit rien, celle publiée par le CNR pour l\'année du prix' },
    { c: 'gazoleRef', l: 'Gazole de référence HT', type: 'fin', max: 20, aide: 'Prix à la date de signature ou de dernière révision' },
  ] },
];
export const CHAMPS = GROUPES.flatMap(g => g.champs);

export const STATUTS_POINT = ['À vérifier', 'Conforme', 'À négocier', 'Alerte'];
// Repères vérifiés le 1er janvier 2027 sur l'annexe IX du code des transports (art. D3224-3).
export const POINTS = [
  { c: 'prix', l: 'Prix', repere: 'Prix librement convenu, devant assurer une juste rémunération (art. 1.2 et 8.1)', q: 'Le prix couvre-t-il votre coût complet ?', demande: 'un prix qui couvre les coûts de la prestation' },
  { c: 'revision', l: 'Révision annuelle', repere: 'Renégociable sur demande, et au moins chaque année à la date anniversaire (art. 8.2)', q: 'Date de la dernière révision ?', demande: 'une clause de révision annuelle du prix' },
  { c: 'carburant', l: 'Révision carburant', repere: 'Révision de plein droit. Si le contrat ne dit rien, la référence est celle du CNR (code des transports, L3222-1 et L3222-2)', q: 'La révision apparaît-elle sur vos factures ?', demande: 'l\'application mensuelle de la révision carburant, avec sa référence écrite', general: true },
  { c: 'mentionCarburant', l: 'Mention carburant sur facture', repere: 'La facture indique les charges de carburant (art. 13.2)', q: 'La ligne existe-t-elle ?', demande: 'la mention des charges de carburant sur la facture' },
  { c: 'paiement', l: 'Délai de paiement', repere: '30 jours maximum après émission de la facture (art. 13.1)', q: 'Délai réellement constaté ?', demande: 'le respect du délai de paiement de 30 jours' },
  { c: 'retard', l: 'Retard de paiement', repere: 'Intérêts à 5 fois le taux légal + 40 € d\'indemnité (art. 13.6)', q: 'Des retards non facturés ?', demande: 'le règlement des intérêts et indemnités de retard' },
  { c: 'compensation', l: 'Litiges déduits des factures', repere: 'Déduire d\'office un dommage allégué du prix du transport est interdit (art. 13.4)', q: 'Des litiges sont-ils retenus sans votre accord ?', demande: 'l\'arrêt des retenues pour litige décidées sans notre accord' },
  { c: 'preavis', l: 'Préavis de rupture', repere: '1 mois jusqu\'à 6 mois de relation ; 2 mois jusqu\'à 1 an ; 3 mois jusqu\'à 3 ans ; au-delà, 4 mois + 1 semaine par année complète, 6 mois maximum (art. 14.2)', q: 'Quel préavis est écrit au contrat ?', demande: 'un préavis de rupture au moins égal à celui du contrat type' },
  { c: 'economie', l: 'Conditions pendant le préavis', repere: 'L\'économie du contrat est maintenue (art. 14.3)', q: 'Le volume peut-il baisser pendant le préavis ?', demande: 'le maintien du volume et du prix pendant le préavis' },
  { c: 'faute', l: 'Rupture pour faute', repere: 'Manquement grave ou répété, après mise en demeure restée 15 jours sans effet ; quelques manquements en dispensent (art. 14.4)', q: 'Quelles fautes le contrat ajoute-t-il ?', demande: 'une liste limitée des fautes permettant une rupture immédiate' },
  { c: 'penalites', l: 'Pénalités', repere: 'Le contrat type ne fixe pas de pénalité forfaitaire de retard (art. 10.1)', q: 'Montant, plafond et moyen de contester ?', demande: 'un plafond mensuel de pénalités et une procédure de contestation', general: true },
  { c: 'volume', l: 'Volume garanti', repere: 'À négocier : à rechercher dans le contrat', q: 'Minimum par jour, et compensation en dessous ?', demande: 'un volume minimum garanti par jour', general: true },
  { c: 'palier', l: 'Palier de remise', repere: 'À négocier : à rechercher dans la grille tarifaire', q: 'À partir de quel chiffre d\'affaires par route ?', demande: 'le relèvement ou la suppression du palier de remise', general: true },
  { c: 'assurances', l: 'Assurances', repere: 'Automobile, responsabilité civile et marchandises à la charge du sous-traitant (art. 11)', q: 'Attestations à jour et plafonds suffisants ?', demande: 'une clarification des garanties d\'assurance exigées' },
  { c: 'demarchage', l: 'Non-démarchage', repere: 'Pendant la relation et 12 mois après, pour les prestations confiées (art. 9.2)', q: 'Le contrat va-t-il plus loin ?', demande: 'une clause de non-démarchage limitée à 12 mois' },
  { c: 'confidentialite', l: 'Confidentialité', repere: 'Confidentialité pendant la relation (art. 9.3)', q: 'Pouvez-vous montrer la grille tarifaire à votre conseil ?', demande: 'le droit de communiquer le contrat à nos conseils' },
  { c: 'dependance', l: 'Dépendance au client', repere: 'Repère de gestion, pas une règle du contrat type', q: 'Quelle part de votre chiffre d\'affaires dépend de ce client ?', demande: null, general: true },
];

export const STATUTS_PIECE = ['À demander', 'Demandé', 'Reçu', 'Sans objet'];
export const PIECES = [
  { c: 'contrat', l: 'Contrat et avenants', pourquoi: 'Onglet Contrat' },
  { c: 'grille', l: 'Grille tarifaire actuelle', pourquoi: 'Tarif actuel' },
  { c: 'offre', l: 'Nouvelle proposition tarifaire', pourquoi: 'Offre' },
  { c: 'activite', l: 'Relevés d\'activité des 3 à 6 derniers mois', pourquoi: 'Volume, jours, taux de qualité' },
  { c: 'factures', l: 'Factures émises et dates de paiement', pourquoi: 'Retenues, pénalités, délais' },
  { c: 'paie', l: 'Bulletins de paie des chauffeurs, noms masqués', pourquoi: 'Coût employeur' },
  { c: 'vehicules', l: 'Contrats de location ou de crédit-bail', pourquoi: 'Coût des véhicules' },
  { c: 'carburant', l: 'Factures de carburant et d\'entretien sur 12 mois', pourquoi: 'Coût au kilomètre' },
  { c: 'assurance', l: 'Attestations et échéanciers d\'assurance', pourquoi: 'Assurances' },
  { c: 'bilan', l: 'Dernier bilan ou balance', pourquoi: 'Frais généraux' },
  { c: 'accord', l: 'Accord écrit sur l\'audit et la confidentialité', pourquoi: 'Seulement si vous auditez le dossier d\'une autre entreprise' },
];

export const MAX_TOURNEES = 40;

export function nouvelleTournee(nom = '') {
  return { nom, ...Object.fromEntries(CHAMPS.map(c => [c.c, null])) };
}
export function nouveauDossier(titre = 'Nouveau dossier') {
  return { titre, societe: '', donneur: '', unite: 'colis', relation: 'sous-traitance', etat: 'en_cours',
    tournees: [nouvelleTournee('Tournée 1')],
    contrat: { debut: '', revision: '', partCA: null, points: {} }, pieces: {}, courrier: null };
}

const texte = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
const cle = (v, table, defaut) => Object.hasOwn(table, v) ? v : defaut;
const date = v => typeof v === 'string' && /^(19|20)\d\d-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : '';
export function borner(v, champ) {
  if (v === null || v === undefined || v === '') return null;
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= (champ.max ?? 1e8) ? v : undefined;
}

// Ne garde que les clés connues. Lève une erreur sur un nombre hors limites : jamais de correction muette.
export function valider(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.tournees)) throw new Error('Dossier illisible.');
  if (d.tournees.length < 1 || d.tournees.length > MAX_TOURNEES) throw new Error(`Un dossier contient de 1 à ${MAX_TOURNEES} tournées.`);
  const tournees = d.tournees.map((t, i) => {
    const r = { nom: texte(t?.nom, 80) };
    for (const ch of CHAMPS) {
      const v = borner(t?.[ch.c], ch);
      if (v === undefined) throw new Error(`Valeur incorrecte : ${ch.l.replace(/ ?\(?\{.*?\}\)?/, '')}, tournée ${i + 1}.`);
      r[ch.c] = v;
    }
    return r;
  });
  const points = {}, pieces = {};
  for (const p of POINTS) {
    const s = d.contrat?.points?.[p.c];
    if (s && typeof s === 'object') points[p.c] = { statut: STATUTS_POINT.includes(s.statut) ? s.statut : STATUTS_POINT[0], note: texte(s.note, 2000) };
  }
  for (const p of PIECES) if (STATUTS_PIECE.includes(d.pieces?.[p.c])) pieces[p.c] = d.pieces[p.c];
  const partCA = borner(d.contrat?.partCA, { max: 1 });
  if (partCA === undefined) throw new Error('La part du chiffre d\'affaires doit être comprise entre 0 et 100 %.');
  return {
    titre: texte(d.titre, 120).trim() || 'Sans titre', societe: texte(d.societe, 120), donneur: texte(d.donneur, 120),
    unite: cle(d.unite, UNITES, 'colis'), relation: cle(d.relation, RELATIONS, 'sous-traitance'), etat: cle(d.etat, ETATS, 'en_cours'),
    tournees, contrat: { debut: date(d.contrat?.debut), revision: date(d.contrat?.revision), partCA, points }, pieces,
    courrier: typeof d.courrier === 'string' ? d.courrier.slice(0, 20000) : null,
  };
}
