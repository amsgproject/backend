import type { Request, Response } from 'express';
import { ConfigurationBorne } from './configuration-borne';

export const NOM_COOKIE_BORNE = 'jeton_borne';
const CHEMIN_COOKIE = '/graphql';

/** HttpOnly : le jeton d'appareil reste illisible par JavaScript, même sur la page de la borne. */
export function poserCookieBorne(
  res: Response,
  jeton: string,
  configuration: ConfigurationBorne,
): void {
  res.cookie(NOM_COOKIE_BORNE, jeton, {
    httpOnly: true,
    secure: configuration.enProduction,
    sameSite: 'strict',
    path: CHEMIN_COOKIE,
    maxAge: configuration.dureeSessionMs,
  });
}

export function effacerCookieBorne(
  res: Response,
  configuration: ConfigurationBorne,
): void {
  res.clearCookie(NOM_COOKIE_BORNE, {
    httpOnly: true,
    secure: configuration.enProduction,
    sameSite: 'strict',
    path: CHEMIN_COOKIE,
  });
}

export function lireCookieBorne(req: Request): string | undefined {
  const entete = req.headers?.cookie;
  if (!entete) return undefined;
  for (const morceau of entete.split(';')) {
    const separateur = morceau.indexOf('=');
    if (separateur < 0) continue;
    if (morceau.slice(0, separateur).trim() === NOM_COOKIE_BORNE) {
      const valeur = morceau.slice(separateur + 1).trim();
      return valeur ? decodeURIComponent(valeur) : undefined;
    }
  }
  return undefined;
}
