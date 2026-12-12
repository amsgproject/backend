import type { Request, Response } from 'express';
import { TerminalConfiguration } from './configuration-borne';

export const TERMINAL_COOKIE_NAME = 'jeton_borne';
const COOKIE_PATH = '/graphql';
/** Le cookie dure longtemps : la fin de session est décidée par le serveur, jamais par le navigateur. */
const COOKIE_MAX_AGE_MS = 400 * 24 * 3_600_000;

/** HttpOnly : le jeton d'appareil reste illisible par JavaScript, même sur la page de la borne. */
export function setTerminalCookie(
  res: Response,
  token: string,
  configuration: TerminalConfiguration,
): void {
  res.cookie(TERMINAL_COOKIE_NAME, token, {
    httpOnly: true,
    secure: configuration.enProduction,
    sameSite: 'strict',
    path: COOKIE_PATH,
    maxAge: COOKIE_MAX_AGE_MS,
  });
}

export function clearTerminalCookie(
  res: Response,
  configuration: TerminalConfiguration,
): void {
  res.clearCookie(TERMINAL_COOKIE_NAME, {
    httpOnly: true,
    secure: configuration.enProduction,
    sameSite: 'strict',
    path: COOKIE_PATH,
  });
}

export function readTerminalCookie(req: Request): string | undefined {
  const header = req.headers?.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === TERMINAL_COOKIE_NAME) {
      const value = part.slice(separator + 1).trim();
      return value ? decodeURIComponent(value) : undefined;
    }
  }
  return undefined;
}
