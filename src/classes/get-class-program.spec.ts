import { ExpectedErrorAssertion } from '../../test/support/expected-error-assertion';
import { NoClassDescription } from './class-description';
import { CreateSchoolClass } from './create-school-class';
import { DeleteSchoolClass } from './delete-school-class';
import { GetClassProgram } from './get-class-program';
import {
  InMemorySchoolClassRepository,
  SequentialClassIdGenerator,
} from './in-memory-school-class-adapters';

describe('GetClassProgram', () => {
  it("A1 : Consulter l'état d'attribution d'une classe active sans programme (ex. 4ème A) indique qu'aucun programme ne lui est attribué", async () => {
    const repository = new InMemorySchoolClassRepository();
    const createSchoolClass = new CreateSchoolClass(
      repository,
      new SequentialClassIdGenerator(),
    );
    const getClassProgram = new GetClassProgram(repository);
    const schoolClass = await createSchoolClass.execute(
      '4ème A',
      new NoClassDescription(),
    );

    const assignedProgram = await getClassProgram.execute(
      schoolClass.toView().id,
    );

    expect(
      assignedProgram.fold(
        () => 'unassigned',
        (programId) => programId,
      ),
    ).toBe('unassigned');
  });

  it("A8 : Consulter l'état d'attribution d'une classe inexistante ou supprimée est rejeté avec une erreur explicite", async () => {
    const repository = new InMemorySchoolClassRepository();
    const createSchoolClass = new CreateSchoolClass(
      repository,
      new SequentialClassIdGenerator(),
    );
    const deleteSchoolClass = new DeleteSchoolClass(repository);
    const getClassProgram = new GetClassProgram(repository);
    const deleted = await createSchoolClass.execute(
      '4ème A',
      new NoClassDescription(),
    );
    await deleteSchoolClass.execute(deleted.toView().id);

    await new ExpectedErrorAssertion(() =>
      getClassProgram.execute('class-999'),
    ).throwsCatalogError('CLASSE_INTROUVABLE', 404);
    await new ExpectedErrorAssertion(() =>
      getClassProgram.execute(deleted.toView().id),
    ).throwsCatalogError('CLASSE_INTROUVABLE', 404);
  });
});
