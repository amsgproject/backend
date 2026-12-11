const MINUTE = 60_000;
const QUART_D_HEURE = 15 * MINUTE;

/** Source unique des limites de débit : jamais de valeur écrite dans un résolveur. */
export const LIMITES = {
  /** Filet général, appliqué à toute opération qui n'a pas de limite propre. */
  general: {
    minute: { limit: 120, ttl: MINUTE },
    quart: { limit: 1000, ttl: QUART_D_HEURE },
  },
  connexion: {
    minute: { limit: 5, ttl: MINUTE },
    quart: { limit: 20, ttl: QUART_D_HEURE },
  },
  rafraichir: {
    minute: { limit: 30, ttl: MINUTE },
    quart: { limit: 200, ttl: QUART_D_HEURE },
  },
  motDePasseOublie: {
    minute: { limit: 3, ttl: MINUTE },
    quart: { limit: 3, ttl: QUART_D_HEURE },
  },
  reinitialiser: {
    minute: { limit: 5, ttl: MINUTE },
    quart: { limit: 5, ttl: QUART_D_HEURE },
  },
  changerMotDePasse: {
    minute: { limit: 5, ttl: MINUTE },
    quart: { limit: 5, ttl: QUART_D_HEURE },
  },
  appairerBorne: {
    minute: { limit: 10, ttl: MINUTE },
    quart: { limit: 10, ttl: QUART_D_HEURE },
  },
  qrBorne: {
    minute: { limit: 20, ttl: MINUTE },
    quart: { limit: 200, ttl: QUART_D_HEURE },
  },
} as const;

/** Fenêtres déclarées une fois ; chaque opération les surcharge avec @Throttle(LIMITES.x). */
export const FENETRES_DEBIT = [
  { name: 'minute', ...LIMITES.general.minute },
  { name: 'quart', ...LIMITES.general.quart },
];
