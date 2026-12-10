import { verifierMotDePasse } from './politique-mot-de-passe';

const CONTEXTE = {
  email: 'awa.diop@ecole.sn',
  prenom: 'Awa',
  nom: 'Diop',
};

const codeFaible = expect.objectContaining({
  response: expect.objectContaining({ code: 'MOT_DE_PASSE_FAIBLE' }),
});

describe('verifierMotDePasse', () => {
  it('accepte un mot de passe long et sans lien avec le compte', () => {
    expect(() =>
      verifierMotDePasse('cheval-batterie-agrafe-92', CONTEXTE),
    ).not.toThrow();
  });

  it.each(['court1', 'a'.repeat(129)])(
    'refuse une longueur hors limites (%s)',
    (motDePasse) => {
      expect(() => verifierMotDePasse(motDePasse, CONTEXTE)).toThrow(
        codeFaible,
      );
    },
  );

  it.each(['Diop-123456789', 'xxAWAxxxxxxxxx1', 'awa.diop-2026-xx'])(
    'refuse un mot de passe contenant le nom, le prénom ou l’e-mail (%s)',
    (motDePasse) => {
      expect(() => verifierMotDePasse(motDePasse, CONTEXTE)).toThrow(
        codeFaible,
      );
    },
  );

  it('refuse un mot de passe trop courant', () => {
    expect(() => verifierMotDePasse('MotDePasse123', CONTEXTE)).toThrow(
      codeFaible,
    );
  });
});
