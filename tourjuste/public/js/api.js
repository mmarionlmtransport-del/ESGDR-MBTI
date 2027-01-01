// Deux sources de données avec les mêmes méthodes : le serveur, ou la démonstration dans le navigateur.
import { valider, nouveauDossier } from './modele.js';
import { resumer } from './calcul.js';
import { exempleAnnote, exempleRegional } from './exemples.js';

export class ErreurApi extends Error { constructor(m, code) { super(m); this.code = code; } }

async function appel(methode, url, corps) {
  let r;
  try { r = await fetch(url, { method: methode, headers: corps !== undefined || methode !== 'GET' ? { 'content-type': 'application/json' } : {}, body: methode === 'GET' ? undefined : JSON.stringify(corps ?? {}) }); }
  catch { throw new ErreurApi('Connexion impossible. Vérifiez votre réseau.', 0); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { location.href = '/connexion'; throw new ErreurApi(j.erreur, 401); }
  if (!r.ok) throw new ErreurApi(j.erreur || 'Le service ne répond pas. Réessayez.', r.status);
  return j;
}
const serveur = {
  session: () => appel('GET', '/api/session'), dossiers: () => appel('GET', '/api/dossiers'), dossier: id => appel('GET', `/api/dossiers/${id}`),
  creer: donnees => appel('POST', '/api/dossiers', { donnees }), enregistrer: (id, version, donnees) => appel('PUT', `/api/dossiers/${id}`, { version, donnees }),
  dupliquer: id => appel('POST', `/api/dossiers/${id}/dupliquer`), supprimer: id => appel('DELETE', `/api/dossiers/${id}`), restaurer: id => appel('POST', `/api/dossiers/${id}/restaurer`),
  equipe: () => appel('GET', '/api/equipe'), inviter: b => appel('POST', '/api/equipe/invitations', b), retirerInvitation: id => appel('DELETE', `/api/equipe/invitations/${id}`), retirerMembre: id => appel('DELETE', `/api/equipe/${id}`),
  compte: b => appel('PUT', '/api/compte', b), motdepasse: b => appel('POST', '/api/compte/motdepasse', b), supprimerCompte: b => appel('DELETE', '/api/compte', b),
  abonner: () => appel('POST', '/api/facturation/abonnement'), portail: () => appel('POST', '/api/facturation/portail'), deconnecter: () => appel('POST', '/api/deconnexion'),
};

function demo() {
  const CLE = 'demo-dossiers-1', id = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
  const copie = x => JSON.parse(JSON.stringify(x));
  let l;
  try { l = JSON.parse(localStorage.getItem(CLE)).map(d => ({ ...d, donnees: valider(d.donnees) })); } catch { l = null; }
  if (!l?.length) l = [exempleAnnote(), exempleRegional()].map((donnees, i) => ({ id: id(), version: 1, maj: Date.now() - i * 864e5, donnees }));
  const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(l)); } catch { /* stockage refusé : la démonstration marche quand même */ } };
  const trouver = i => l.find(d => d.id === i && !d.supprime) || (() => { throw new ErreurApi('Ce dossier n\'existe pas ou a été supprimé.', 404); })();
  const ajouter = donnees => { const d = { id: id(), version: 1, maj: Date.now(), donnees: valider(donnees) }; l.unshift(d); garder(); return copie(d); };
  return {
    session: async () => ({ utilisateur: { id: 'demo', nom: 'Démonstration', role: 'proprietaire' }, entreprise: 'Exemple Transport', abonnement: { ouvert: true } }),
    dossiers: async () => l.filter(d => !d.supprime).sort((a, b) => b.maj - a.maj).map(resumer), dossier: async i => copie(trouver(i)),
    creer: async d => ajouter(d || nouveauDossier()),
    enregistrer: async (i, _v, donnees) => { const d = trouver(i); d.donnees = valider(donnees); d.version++; d.maj = Date.now(); garder(); return { version: d.version, maj: d.maj }; },
    dupliquer: async i => { const d = copie(trouver(i).donnees); return ajouter({ ...d, titre: `${d.titre} (copie)`, etat: 'en_cours', courrier: null }); },
    supprimer: async i => { trouver(i).supprime = true; garder(); }, restaurer: async i => { delete l.find(d => d.id === i).supprime; garder(); },
  };
}
export const DEMO = document.body.dataset.mode === 'demo';
// Publiée hors du serveur, la démonstration ne peut ni imprimer ni télécharger.
export const STATIQUE = document.body.dataset.statique === '1';
export const api = DEMO ? demo() : serveur;
