import { HttpException } from '@nestjs/common';
import {
  CATALOGUE_ERREURS,
  CodeErreur,
} from '../../src/commun/erreurs/catalogue-erreurs';

export class ExpectedErrorAssertion {
  constructor(private readonly action: () => Promise<unknown>) {}

  async throwsCatalogError(
    expectedCode: CodeErreur,
    expectedStatus: number,
  ): Promise<void> {
    try {
      await this.action();
      throw new Error(`Expected catalog error ${expectedCode} to be thrown`);
    } catch (caught: unknown) {
      expect(caught).toBeInstanceOf(HttpException);
      const exception = caught as HttpException;
      expect(exception.getStatus()).toBe(expectedStatus);
      expect(exception.getResponse()).toEqual({
        code: expectedCode,
        message: CATALOGUE_ERREURS[expectedCode].message,
      });
    }
  }
}
