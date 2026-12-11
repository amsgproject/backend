const MINUTE = 60_000;
const QUARTER_HOUR = 15 * MINUTE;

/** Source unique des limites de débit : jamais de valeur écrite dans un résolveur. */
export const LIMITS = {
  /** Filet général, appliqué à toute opération qui n'a pas de limite propre. */
  general: {
    minute: { limit: 120, ttl: MINUTE },
    quarter: { limit: 1000, ttl: QUARTER_HOUR },
  },
  login: {
    minute: { limit: 5, ttl: MINUTE },
    quarter: { limit: 20, ttl: QUARTER_HOUR },
  },
  refresh: {
    minute: { limit: 30, ttl: MINUTE },
    quarter: { limit: 200, ttl: QUARTER_HOUR },
  },
  forgottenPassword: {
    minute: { limit: 3, ttl: MINUTE },
    quarter: { limit: 3, ttl: QUARTER_HOUR },
  },
  reset: {
    minute: { limit: 5, ttl: MINUTE },
    quarter: { limit: 5, ttl: QUARTER_HOUR },
  },
  changePassword: {
    minute: { limit: 5, ttl: MINUTE },
    quarter: { limit: 5, ttl: QUARTER_HOUR },
  },
  pairTerminal: {
    minute: { limit: 10, ttl: MINUTE },
    quarter: { limit: 10, ttl: QUARTER_HOUR },
  },
  scanQr: {
    minute: { limit: 20, ttl: MINUTE },
    quarter: { limit: 200, ttl: QUARTER_HOUR },
  },
  qrTerminal: {
    minute: { limit: 20, ttl: MINUTE },
    quarter: { limit: 200, ttl: QUARTER_HOUR },
  },
} as const;

/** Fenêtres déclarées une fois ; chaque opération les surcharge avec @Throttle(LIMITES.x). */
export const THROTTLE_WINDOWS = [
  { name: 'minute', ...LIMITS.general.minute },
  { name: 'quarter', ...LIMITS.general.quarter },
];
