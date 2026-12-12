import { error } from '../commun/erreurs/catalogue-erreurs';

export const MIN_PASSWORD_LENGTH = 12;
/** Borne haute : évite qu'un mot de passe géant serve à saturer le hachage. */
export const MAX_PASSWORD_LENGTH = 128;

const TRIVIAL_PASSWORDS = new Set([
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

export interface PolicyContext {
  email: string;
  firstName: string;
  lastName: string;
}

/** La longueur compte plus que la composition (NIST 800-63B). */
export function verifyPassword(password: string, context: PolicyContext): void {
  if (
    password.length < MIN_PASSWORD_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    throw error('WEAK_PASSWORD', {
      detail: `Entre ${MIN_PASSWORD_LENGTH} et ${MAX_PASSWORD_LENGTH} caractères`,
    });
  }

  const lowercase = password.toLowerCase();
  const personalParts = [
    context.email.split('@')[0],
    context.firstName,
    context.lastName,
  ]
    .map((value) => value.trim().toLowerCase())
    .filter((value) => value.length >= 3);
  if (personalParts.some((part) => lowercase.includes(part))) {
    throw error('WEAK_PASSWORD', {
      detail: 'Ne doit pas contenir votre nom, prénom ou e-mail',
    });
  }
  if (TRIVIAL_PASSWORDS.has(lowercase)) {
    throw error('WEAK_PASSWORD', {
      detail: 'Mot de passe trop courant',
    });
  }
}
