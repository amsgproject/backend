const UNIQUENESS_VIOLATION_CODE = '23505';

export const isUniquenessViolation = (error: unknown): boolean =>
  (error as { driverError?: { code?: string } })?.driverError?.code ===
  UNIQUENESS_VIOLATION_CODE;

export const violatedConstraint = (error: unknown): string | undefined =>
  (error as { driverError?: { constraint?: string } })?.driverError?.constraint;
