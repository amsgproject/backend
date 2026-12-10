const CODE_VIOLATION_UNICITE = '23505';

export const estViolationUnicite = (erreur: unknown): boolean =>
  (erreur as { driverError?: { code?: string } })?.driverError?.code ===
  CODE_VIOLATION_UNICITE;

export const contrainteViolee = (erreur: unknown): string | undefined =>
  (erreur as { driverError?: { constraint?: string } })?.driverError
    ?.constraint;
