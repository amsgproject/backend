import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CATALOGUE_ERREURS, erreur } from './catalogue-erreurs';

const lireCsv = () =>
  readFileSync(join(process.cwd(), 'docs', 'CODES-ERREUR.csv'), 'utf-8')
    .split(/\r?\n/)
    .slice(1)
    .filter(Boolean)
    .map((ligne) => {
      const [code, statut, message] = ligne.split(';');
      return { code, statut: Number(statut), message };
    });

describe('catalogue des erreurs', () => {
  it('reste identique au fichier docs/CODES-ERREUR.csv', () => {
    const csv = lireCsv();
    const catalogue = Object.entries(CATALOGUE_ERREURS).map(([code, v]) => ({
      code,
      statut: v.statut,
      message: v.message,
    }));

    expect(catalogue).toEqual(csv);
  });

  it('crée une erreur avec le statut et le message du catalogue', () => {
    const exception = erreur('IDENTIFIANTS_INVALIDES');

    expect(exception.getStatus()).toBe(401);
    expect(exception.getResponse()).toEqual({
      code: 'IDENTIFIANTS_INVALIDES',
      message: 'Adresse e-mail ou mot de passe incorrect',
    });
  });

  it('accepte un détail sans changer le code ni le statut', () => {
    const exception = erreur('MOT_DE_PASSE_FAIBLE', { detail: 'Trop court' });

    expect(exception.getStatus()).toBe(400);
    expect(exception.getResponse()).toMatchObject({
      code: 'MOT_DE_PASSE_FAIBLE',
      detail: 'Trop court',
    });
  });
});
