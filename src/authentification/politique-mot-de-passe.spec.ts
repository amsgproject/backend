import { verifyPassword } from './politique-mot-de-passe';

const CONTEXT = {
  email: 'awa.diop@ecole.sn',
  firstName: 'Awa',
  lastName: 'Diop',
};

const weakCode = expect.objectContaining({
  response: expect.objectContaining({ code: 'WEAK_PASSWORD' }),
});

describe('verifyPassword', () => {
  it('accepte un mot de passe long et sans lien avec le compte', () => {
    expect(() =>
      verifyPassword('cheval-batterie-agrafe-92', CONTEXT),
    ).not.toThrow();
  });

  it.each(['court1', 'a'.repeat(129)])(
    'refuse une longueur hors limites (%s)',
    (password) => {
      expect(() => verifyPassword(password, CONTEXT)).toThrow(weakCode);
    },
  );

  it.each(['Diop-123456789', 'xxAWAxxxxxxxxx1', 'awa.diop-2026-xx'])(
    'refuse un mot de passe contenant le nom, le prénom ou l’e-mail (%s)',
    (password) => {
      expect(() => verifyPassword(password, CONTEXT)).toThrow(weakCode);
    },
  );

  it('refuse un mot de passe trop courant', () => {
    expect(() => verifyPassword('MotDePasse123', CONTEXT)).toThrow(weakCode);
  });
});
