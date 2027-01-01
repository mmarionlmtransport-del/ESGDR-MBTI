import { nouveauDossier, nouvelleTournee, valider } from './modele.js';

// Chiffres fictifs.
const communs = { jours: 22, routes: 1, retenuesOffre: 0, palierActuel: 0, tauxActuel: 0, palierOffre: 200, tauxOffre: 0.25, chauffeurs: 2750, remplacements: 0.08, vehicules: 520, assurances: 140, conso: 8.5, prixGazole: 1.4, entretienKm: 0.06, litiges: 60, fraisGeneraux: 350, dirigeant: 300, margeVisee: 0.08, partCarburant: 0.07, gazoleRef: 1.25 };

export function exemple() {
  return valider({ ...nouveauDossier('Renouvellement tournées domicile'), societe: 'Exemple Transport', donneur: 'Messagerie Exemple',
    tournees: [
      { ...nouvelleTournee('Tournée A'), ...communs, volume: 2200, prixActuel: 2.35, qualiteActuel: 260, autresActuel: 120, retenuesActuel: 40, prixOffre: 2.15, qualiteOffre: 360, autresOffre: 120, km: 2400 },
      { ...nouvelleTournee('Tournée B'), ...communs, volume: 1700, prixActuel: 2.45, qualiteActuel: 180, autresActuel: 90, retenuesActuel: 0, prixOffre: 2.2, qualiteOffre: 280, autresOffre: 90, km: 3100 },
    ] });
}

export function exempleAnnote() {
  const d = exemple();
  d.contrat = { debut: '2022-03-14', revision: '2025-03-14', partCA: 0.72, points: {
    prix: { statut: 'À négocier', note: 'La tournée B ne couvre pas son coût.' },
    revision: { statut: 'À négocier', note: 'Aucune révision depuis mars 2025.' },
    palier: { statut: 'Alerte', note: 'Nouveau palier à 200 € par route, 25 % de remise au-delà.' },
    paiement: { statut: 'Conforme', note: '30 jours, respectés.' },
  } };
  d.pieces = { contrat: 'Reçu', grille: 'Reçu', offre: 'Reçu', activite: 'Reçu', factures: 'Demandé', paie: 'Reçu', accord: 'Sans objet' };
  return valider(d);
}

export function exempleRegional() {
  return valider({ ...nouveauDossier('Lignes régionales palettes'), societe: 'Exemple Transport', donneur: 'Industriel Exemple', unite: 'palette', relation: 'direct',
    tournees: [{ ...nouvelleTournee('Ligne nord'), jours: 21, routes: 1, volume: 620, prixActuel: 18.5, qualiteActuel: 0, autresActuel: 150, retenuesActuel: 0, palierActuel: 0, tauxActuel: 0, prixOffre: 18.9, qualiteOffre: 0, autresOffre: 150, retenuesOffre: 0, palierOffre: 0, tauxOffre: 0, chauffeurs: 3650, remplacements: 0.1, vehicules: 1750, assurances: 310, km: 7200, conso: 26, prixGazole: 1.32, entretienKm: 0.11, litiges: 50, fraisGeneraux: 900, dirigeant: 400, margeVisee: 0.05, partCarburant: 0.2, gazoleRef: 1.25 }],
    contrat: { debut: '2024-09-02', revision: '2026-09-02', partCA: 0.18, points: { carburant: { statut: 'Conforme', note: '' } } } });
}
