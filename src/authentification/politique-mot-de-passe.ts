import { erreur } from '../commun/erreurs/catalogue-erreurs';

export const LONGUEUR_MIN_MOT_DE_PASSE = 12;
/** Borne haute : évite qu'un mot de passe géant serve à saturer le hachage. */
export const LONGUEUR_MAX_MOT_DE_PASSE = 128;

const MOTS_DE_PASSE_TRIVIAUX = new Set([
  'motdepasse123',
  'motdepasse1234',
  'azertyuiop12',
  'azertyuiopqsdf',
  'password1234',
  'password12345',
  'passw0rd1234',
  'administrateur',
  'bienvenue1234',
  '123456789012',
  'qwertyuiop12',
  'changeme1234',
]);

export interface ContextePolitique {
  email: string;
  prenom: string;
  nom: string;
}

/** La longueur compte plus que la composition (NIST 800-63B). */
export function verifierMotDePasse(
  motDePasse: string,
  contexte: ContextePolitique,
): void {
  if (
    motDePasse.length < LONGUEUR_MIN_MOT_DE_PASSE ||
    motDePasse.length > LONGUEUR_MAX_MOT_DE_PASSE
  ) {
    throw erreur('MOT_DE_PASSE_FAIBLE', {
      detail: `Entre ${LONGUEUR_MIN_MOT_DE_PASSE} et ${LONGUEUR_MAX_MOT_DE_PASSE} caractères`,
    });
  }

  const minuscule = motDePasse.toLowerCase();
  const partiesPersonnelles = [
    contexte.email.split('@')[0],
    contexte.prenom,
    contexte.nom,
  ]
    .map((valeur) => valeur.trim().toLowerCase())
    .filter((valeur) => valeur.length >= 3);
  if (partiesPersonnelles.some((partie) => minuscule.includes(partie))) {
    throw erreur('MOT_DE_PASSE_FAIBLE', {
      detail: 'Ne doit pas contenir votre nom, prénom ou e-mail',
    });
  }
  if (MOTS_DE_PASSE_TRIVIAUX.has(minuscule)) {
    throw erreur('MOT_DE_PASSE_FAIBLE', {
      detail: 'Mot de passe trop courant',
    });
  }
}
