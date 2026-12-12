import type { Request, Response } from 'express';
import { error } from '../commun/erreurs/catalogue-erreurs';
import { AuthenticationConfiguration } from './configuration-authentification';

export const REFRESH_COOKIE_NAME = 'jeton_rafraichissement';
const COOKIE_PATH = '/graphql';

/** Contexte GraphQL : la requête et la réponse HTTP (nécessaire pour poser le cookie). */
export interface GraphqlContext {
  req: Request;
  res: Response;
  /** Chargeurs groupés, créés à la demande et propres à une requête. */
  loaders?: Record<string, unknown>;
}

/** HttpOnly : illisible par JavaScript. Strict : jamais envoyé depuis un autre site. */
export function setRefreshCookie(
  res: Response,
  token: string,
  configuration: AuthenticationConfiguration,
): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: configuration.enProduction,
    sameSite: 'strict',
    path: COOKIE_PATH,
    maxAge: configuration.refreshDurationMs,
  });
}

export function clearRefreshCookie(
  res: Response,
  configuration: AuthenticationConfiguration,
): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: configuration.enProduction,
    sameSite: 'strict',
    path: COOKIE_PATH,
  });
}

export function readRefreshCookie(req: Request): string | undefined {
  const header = req.headers?.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === REFRESH_COOKIE_NAME) {
      const value = part.slice(separator + 1).trim();
      return value ? decodeURIComponent(value) : undefined;
    }
  }
  return undefined;
}

/** Une requête qui porte le cookie doit venir de notre front : on vérifie l'en-tête Origin quand il est présent. */
export function verifyOrigin(
  req: Request,
  configuration: AuthenticationConfiguration,
): void {
  const origine = req.headers?.origin;
  if (origine && !configuration.origines.includes(origine)) {
    throw error('FORBIDDEN');
  }
}
