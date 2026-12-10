import type { Request, Response } from 'express';
import { erreur } from '../commun/erreurs/catalogue-erreurs';
import { ConfigurationAuthentification } from './configuration-authentification';

export const NOM_COOKIE_RAFRAICHISSEMENT = 'jeton_rafraichissement';
const CHEMIN_COOKIE = '/graphql';

/** Contexte GraphQL : la requête et la réponse HTTP (nécessaire pour poser le cookie). */
export interface ContexteGraphql {
  req: Request;
  res: Response;
  /** Chargeurs groupés, créés à la demande et propres à une requête. */
  chargeurs?: Record<string, unknown>;
}

/** HttpOnly : illisible par JavaScript. Strict : jamais envoyé depuis un autre site. */
export function poserCookieRafraichissement(
  res: Response,
  jeton: string,
  configuration: ConfigurationAuthentification,
): void {
  res.cookie(NOM_COOKIE_RAFRAICHISSEMENT, jeton, {
    httpOnly: true,
    secure: configuration.enProduction,
    sameSite: 'strict',
    path: CHEMIN_COOKIE,
    maxAge: configuration.dureeRafraichissementMs,
  });
}

export function effacerCookieRafraichissement(
  res: Response,
  configuration: ConfigurationAuthentification,
): void {
  res.clearCookie(NOM_COOKIE_RAFRAICHISSEMENT, {
    httpOnly: true,
    secure: configuration.enProduction,
    sameSite: 'strict',
    path: CHEMIN_COOKIE,
  });
}

export function lireCookieRafraichissement(req: Request): string | undefined {
  const entete = req.headers?.cookie;
  if (!entete) return undefined;
  for (const morceau of entete.split(';')) {
    const separateur = morceau.indexOf('=');
    if (separateur < 0) continue;
    if (morceau.slice(0, separateur).trim() === NOM_COOKIE_RAFRAICHISSEMENT) {
      const valeur = morceau.slice(separateur + 1).trim();
      return valeur ? decodeURIComponent(valeur) : undefined;
    }
  }
  return undefined;
}

/** Une requête qui porte le cookie doit venir de notre front : on vérifie l'en-tête Origin quand il est présent. */
export function verifierOrigine(
  req: Request,
  configuration: ConfigurationAuthentification,
): void {
  const origine = req.headers?.origin;
  if (origine && !configuration.origines.includes(origine)) {
    throw erreur('INTERDIT');
  }
}
