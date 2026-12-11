import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ERROR_CATALOG, error } from './catalogue-erreurs';

const readCsv = () =>
  readFileSync(join(process.cwd(), 'docs', 'CODES-ERREUR.csv'), 'utf-8')
    .split(/\r?\n/)
    .slice(1)
    .filter(Boolean)
    .map((line) => {
      const [code, status, message] = line.split(';');
      return { code, status: Number(status), message };
    });

describe('catalogue des erreurs', () => {
  it('reste identique au fichier docs/CODES-ERREUR.csv', () => {
    const csv = readCsv();
    const catalog = Object.entries(ERROR_CATALOG).map(([code, v]) => ({
      code,
      status: v.status,
      message: v.message,
    }));

    expect(catalog).toEqual(csv);
  });

  it('crée une erreur avec le statut et le message du catalogue', () => {
    const exception = error('INVALID_CREDENTIALS');

    expect(exception.getStatus()).toBe(401);
    expect(exception.getResponse()).toEqual({
      code: 'INVALID_CREDENTIALS',
      message: 'Adresse e-mail ou mot de passe incorrect',
    });
  });

  it('accepte un détail sans changer le code ni le statut', () => {
    const exception = error('WEAK_PASSWORD', { detail: 'Trop court' });

    expect(exception.getStatus()).toBe(400);
    expect(exception.getResponse()).toMatchObject({
      code: 'WEAK_PASSWORD',
      detail: 'Trop court',
    });
  });
});
