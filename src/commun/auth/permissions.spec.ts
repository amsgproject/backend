import { subject } from '@casl/ability';
import { definirPermissions } from './permissions';
import { Role } from './role.enum';

describe('definirPermissions', () => {
  it("l'administrateur peut tout faire", () => {
    const droits = definirPermissions({ role: Role.ADMIN });

    expect(droits.can('delete', 'Utilisateur')).toBe(true);
    expect(droits.can('manage', 'Parametre')).toBe(true);
  });

  it('le gestionnaire lit et gère les cours mais ne gère pas les comptes ni la facturation', () => {
    const droits = definirPermissions({ role: Role.GESTIONNAIRE });

    expect(droits.can('create', 'Cours')).toBe(true);
    expect(droits.can('read', 'Programme')).toBe(true);
    expect(droits.can('create', 'Programme')).toBe(true);
    expect(droits.can('update', 'Programme')).toBe(true);
    expect(droits.can('delete', 'Programme')).toBe(false);
    expect(droits.can('read', 'Facture')).toBe(true);
    expect(droits.can('create', 'Utilisateur')).toBe(false);
    expect(droits.can('update', 'Facture')).toBe(false);
    expect(droits.can('delete', 'Cours')).toBe(false);
  });

  it('le gestionnaire crée et modifie les professeurs, sans les supprimer ni gérer les autres comptes', () => {
    const droits = definirPermissions({ role: Role.GESTIONNAIRE });

    expect(droits.can('create', 'Professeur')).toBe(true);
    expect(droits.can('update', 'Professeur')).toBe(true);
    expect(droits.can('delete', 'Professeur')).toBe(false);
    expect(droits.can('activer', 'Professeur')).toBe(false);
    expect(droits.can('read', 'Utilisateur')).toBe(false);
  });

  describe('le professeur', () => {
    const droits = definirPermissions({
      role: Role.PROFESSEUR,
      professeurId: 'p1',
    });

    it('lit ses propres pointages et factures', () => {
      expect(
        droits.can('read', subject('Pointage', { professeurId: 'p1' })),
      ).toBe(true);
      expect(
        droits.can('read', subject('Facture', { professeurId: 'p1' })),
      ).toBe(true);
    });

    it("ne lit pas ceux d'un autre professeur", () => {
      expect(
        droits.can('read', subject('Pointage', { professeurId: 'p2' })),
      ).toBe(false);
      expect(
        droits.can('read', subject('Seance', { professeurId: 'p2' })),
      ).toBe(false);
    });

    it('ne modifie rien et ne voit pas les autres ressources', () => {
      expect(droits.can('update', 'Pointage')).toBe(false);
      expect(droits.can('read', 'Utilisateur')).toBe(false);
      expect(droits.can('create', 'Cours')).toBe(false);
    });

    it('sans fiche professeur, ne lit rien de concret', () => {
      const sansFiche = definirPermissions({ role: Role.PROFESSEUR });

      expect(
        sansFiche.can('read', subject('Pointage', { professeurId: 'p1' })),
      ).toBe(false);
    });
  });

  it('exporte des règles brutes que le front peut recharger telles quelles', () => {
    const regles = definirPermissions({ role: Role.ADMIN }).rules;

    expect(JSON.parse(JSON.stringify(regles))).toEqual([
      { action: 'manage', subject: 'all' },
    ]);
  });
});
