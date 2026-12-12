import { ExpectedErrorAssertion } from '../../test/support/expected-error-assertion';
import { AssignProgram } from './assign-program';
import { NoClassDescription } from './class-description';
import { CreateSchoolClass } from './create-school-class';
import { DeleteSchoolClass } from './delete-school-class';
import { GetClassProgram } from './get-class-program';
import {
  InMemoryProgramCatalog,
  InMemorySchoolClassRepository,
  SequentialClassIdGenerator,
} from './in-memory-school-class-adapters';
import { UnassignProgram } from './unassign-program';

describe('UnassignProgram', () => {
  it('A9 : Retirer le programme suivi par 4ème A (alors que 4ème B suit aussi Programme 1) la remet sans programme et permet ensuite de lui attribuer Programme 2, sans impacter 4ème B', async () => {
    const repository = new InMemorySchoolClassRepository();
    const createSchoolClass = new CreateSchoolClass(
      repository,
      new SequentialClassIdGenerator(),
    );
    const assignProgram = new AssignProgram(
      repository,
      new InMemoryProgramCatalog(['program-1', 'program-2']),
    );
    const unassignProgram = new UnassignProgram(repository);
    const getClassProgram = new GetClassProgram(repository);
    const fourthA = await createSchoolClass.execute(
      '4ème A',
      new NoClassDescription(),
    );
    const fourthB = await createSchoolClass.execute(
      '4ème B',
      new NoClassDescription(),
    );
    await assignProgram.execute(fourthA.toView().id, 'program-1');
    await assignProgram.execute(fourthB.toView().id, 'program-1');

    const unassigned = await unassignProgram.execute(fourthA.toView().id);

    expect(unassigned.followsProgram('program-1')).toBe(false);
    expect(
      (await getClassProgram.execute(fourthA.toView().id)).fold(
        () => 'unassigned',
        (programId) => programId,
      ),
    ).toBe('unassigned');

    await assignProgram.execute(fourthA.toView().id, 'program-2');

    expect(
      (await getClassProgram.execute(fourthA.toView().id)).fold(
        () => 'unassigned',
        (programId) => programId,
      ),
    ).toBe('program-2');
    expect(
      (await getClassProgram.execute(fourthB.toView().id)).fold(
        () => 'unassigned',
        (programId) => programId,
      ),
    ).toBe('program-1');
  });

  it("A10 : Retirer le programme d'une classe active qui n'a aucun programme attribué est rejeté avec une erreur explicite", async () => {
    const repository = new InMemorySchoolClassRepository();
    const createSchoolClass = new CreateSchoolClass(
      repository,
      new SequentialClassIdGenerator(),
    );
    const unassignProgram = new UnassignProgram(repository);
    const fourthC = await createSchoolClass.execute(
      '4ème C',
      new NoClassDescription(),
    );

    await new ExpectedErrorAssertion(() =>
      unassignProgram.execute(fourthC.toView().id),
    ).throwsCatalogError('CLASSE_SANS_PROGRAMME', 409);
  });

  it("A11 : Retirer le programme d'une classe inexistante ou supprimée est rejeté avec l'erreur « classe introuvable », distincte d'« aucun programme attribué »", async () => {
    const repository = new InMemorySchoolClassRepository();
    const createSchoolClass = new CreateSchoolClass(
      repository,
      new SequentialClassIdGenerator(),
    );
    const assignProgram = new AssignProgram(
      repository,
      new InMemoryProgramCatalog(['program-1']),
    );
    const deleteSchoolClass = new DeleteSchoolClass(repository);
    const unassignProgram = new UnassignProgram(repository);
    const deleted = await createSchoolClass.execute(
      '4ème A',
      new NoClassDescription(),
    );
    await assignProgram.execute(deleted.toView().id, 'program-1');
    await deleteSchoolClass.execute(deleted.toView().id);

    await new ExpectedErrorAssertion(() =>
      unassignProgram.execute('class-999'),
    ).throwsCatalogError('CLASSE_INTROUVABLE', 404);
    await new ExpectedErrorAssertion(() =>
      unassignProgram.execute(deleted.toView().id),
    ).throwsCatalogError('CLASSE_INTROUVABLE', 404);
  });
});
