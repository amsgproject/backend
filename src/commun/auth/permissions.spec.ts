import { subject } from '@casl/ability';
import { definePermissions } from './permissions';
import { Role } from './role.enum';

describe('definePermissions', () => {
  it("l'administrateur peut tout faire", () => {
    const rights = definePermissions({ role: Role.ADMIN });

    expect(rights.can('delete', 'User')).toBe(true);
    expect(rights.can('manage', 'Parametre')).toBe(true);
  });

  it('le gestionnaire lit et gère les cours mais ne gère pas les comptes ni la facturation', () => {
    const rights = definePermissions({ role: Role.MANAGER });

    expect(rights.can('create', 'Cours')).toBe(true);
    expect(rights.can('read', 'Programme')).toBe(true);
    expect(rights.can('create', 'Programme')).toBe(true);
    expect(rights.can('update', 'Programme')).toBe(true);
    expect(rights.can('delete', 'Programme')).toBe(false);
    expect(rights.can('read', 'Facture')).toBe(true);
    expect(rights.can('create', 'User')).toBe(false);
    expect(rights.can('update', 'Facture')).toBe(false);
    expect(rights.can('delete', 'Cours')).toBe(false);
  });

  it('le gestionnaire crée et modifie les professeurs, sans les supprimer ni gérer les autres comptes', () => {
    const rights = definePermissions({ role: Role.MANAGER });

    expect(rights.can('create', 'Teacher')).toBe(true);
    expect(rights.can('update', 'Teacher')).toBe(true);
    expect(rights.can('delete', 'Teacher')).toBe(false);
    expect(rights.can('activer', 'Teacher')).toBe(false);
    expect(rights.can('read', 'User')).toBe(false);
  });

  describe('le professeur', () => {
    const rights = definePermissions({
      role: Role.TEACHER,
      teacherId: 'p1',
    });

    it('lit ses propres pointages et factures', () => {
      expect(rights.can('read', subject('Pointage', { teacherId: 'p1' }))).toBe(
        true,
      );
      expect(rights.can('read', subject('Facture', { teacherId: 'p1' }))).toBe(
        true,
      );
    });

    it("ne lit pas ceux d'un autre professeur", () => {
      expect(rights.can('read', subject('Pointage', { teacherId: 'p2' }))).toBe(
        false,
      );
      expect(rights.can('read', subject('Seance', { teacherId: 'p2' }))).toBe(
        false,
      );
    });

    it('ne modifie rien et ne voit pas les autres ressources', () => {
      expect(rights.can('update', 'Pointage')).toBe(false);
      expect(rights.can('read', 'User')).toBe(false);
      expect(rights.can('create', 'Cours')).toBe(false);
    });

    it('sans fiche professeur, ne lit rien de concret', () => {
      const withoutProfile = definePermissions({ role: Role.TEACHER });

      expect(
        withoutProfile.can('read', subject('Pointage', { teacherId: 'p1' })),
      ).toBe(false);
    });
  });

  it('exporte des règles brutes que le front peut recharger telles quelles', () => {
    const rules = definePermissions({ role: Role.ADMIN }).rules;

    expect(JSON.parse(JSON.stringify(rules))).toEqual([
      { action: 'manage', subject: 'all' },
    ]);
  });
});
