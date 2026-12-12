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

describe('AssignProgram', () => {
  it("A2 : Attribuer un programme existant (même sans aucun enseignement, ex. Programme 1) à une classe active sans programme (4ème A) permet de retrouver l'identifiant de Programme 1 en consultant l'état d'attribution de 4ème A", async () => {
    const repository = new InMemorySchoolClassRepository();
    const createSchoolClass = new CreateSchoolClass(
      repository,
      new SequentialClassIdGenerator(),
    );
    const assignProgram = new AssignProgram(
      repository,
      new InMemoryProgramCatalog(['program-1']),
    );
    const getClassProgram = new GetClassProgram(repository);
    const fourthA = await createSchoolClass.execute(
      '4ème A',
      new NoClassDescription(),
    );

    await assignProgram.execute(fourthA.toView().id, 'program-1');

    expect(
      (await getClassProgram.execute(fourthA.toView().id)).fold(
        () => 'unassigned',
        (programId) => programId,
      ),
    ).toBe('program-1');
  });

  it("A3 : Attribuer un autre programme existant (ex. Programme 2) à une classe active (4ème B) permet de retrouver exactement l'identifiant de Programme 2 en consultant l'état d'attribution de 4ème B", async () => {
    const repository = new InMemorySchoolClassRepository();
    const createSchoolClass = new CreateSchoolClass(
      repository,
      new SequentialClassIdGenerator(),
    );
    const assignProgram = new AssignProgram(
      repository,
      new InMemoryProgramCatalog(['program-1', 'program-2']),
    );
    const getClassProgram = new GetClassProgram(repository);
    const fourthB = await createSchoolClass.execute(
      '4ème B',
      new NoClassDescription(),
    );

    const assigned = await assignProgram.execute(
      fourthB.toView().id,
      'program-2',
    );

    expect(assigned.followsProgram('program-2')).toBe(true);
    expect(
      (await getClassProgram.execute(fourthB.toView().id)).fold(
        () => 'unassigned',
        (programId) => programId,
      ),
    ).toBe('program-2');
  });

  it('A4 : Attribuer Programme 1 à 4ème A et 4ème B, Programme 2 à 3ème A, tandis que 4ème C reste sans programme, permet à chaque classe de restituer son propre état', async () => {
    const repository = new InMemorySchoolClassRepository();
    const createSchoolClass = new CreateSchoolClass(
      repository,
      new SequentialClassIdGenerator(),
    );
    const assignProgram = new AssignProgram(
      repository,
      new InMemoryProgramCatalog(['program-1', 'program-2']),
    );
    const getClassProgram = new GetClassProgram(repository);
    const classes = await Promise.all(
      ['4ème A', '4ème B', '3ème A', '4ème C'].map((name) =>
        createSchoolClass.execute(name, new NoClassDescription()),
      ),
    );
    const [fourthA, fourthB, thirdA] = classes;

    await assignProgram.execute(fourthA.toView().id, 'program-1');
    await assignProgram.execute(fourthB.toView().id, 'program-1');
    await assignProgram.execute(thirdA.toView().id, 'program-2');

    const states = await Promise.all(
      classes.map(async (schoolClass) =>
        (await getClassProgram.execute(schoolClass.toView().id)).fold(
          () => 'unassigned',
          (programId) => programId,
        ),
      ),
    );
    expect(states).toEqual([
      'program-1',
      'program-1',
      'program-2',
      'unassigned',
    ]);
  });

  it("A5 : Tenter d'attribuer un programme (autre ou identique) à une classe qui suit déjà un programme est rejeté avec une erreur explicite, et la classe conserve son programme actuel", async () => {
    const repository = new InMemorySchoolClassRepository();
    const createSchoolClass = new CreateSchoolClass(
      repository,
      new SequentialClassIdGenerator(),
    );
    const assignProgram = new AssignProgram(
      repository,
      new InMemoryProgramCatalog(['program-1', 'program-2']),
    );
    const getClassProgram = new GetClassProgram(repository);
    const fourthA = await createSchoolClass.execute(
      '4ème A',
      new NoClassDescription(),
    );
    await assignProgram.execute(fourthA.toView().id, 'program-1');

    await new ExpectedErrorAssertion(() =>
      assignProgram.execute(fourthA.toView().id, 'program-2'),
    ).throwsCatalogError('CLASSE_A_DEJA_UN_PROGRAMME', 409);
    await new ExpectedErrorAssertion(() =>
      assignProgram.execute(fourthA.toView().id, 'program-1'),
    ).throwsCatalogError('CLASSE_A_DEJA_UN_PROGRAMME', 409);

    expect(
      (await getClassProgram.execute(fourthA.toView().id)).fold(
        () => 'unassigned',
        (programId) => programId,
      ),
    ).toBe('program-1');
  });

  it('A6 : Attribuer un programme inexistant à une classe active est rejeté avec une erreur explicite, et la classe reste sans programme', async () => {
    const repository = new InMemorySchoolClassRepository();
    const createSchoolClass = new CreateSchoolClass(
      repository,
      new SequentialClassIdGenerator(),
    );
    const assignProgram = new AssignProgram(
      repository,
      new InMemoryProgramCatalog(['program-1']),
    );
    const getClassProgram = new GetClassProgram(repository);
    const fourthA = await createSchoolClass.execute(
      '4ème A',
      new NoClassDescription(),
    );

    await new ExpectedErrorAssertion(() =>
      assignProgram.execute(fourthA.toView().id, 'program-999'),
    ).throwsCatalogError('PROGRAMME_INTROUVABLE', 404);

    expect(
      (await getClassProgram.execute(fourthA.toView().id)).fold(
        () => 'unassigned',
        (programId) => programId,
      ),
    ).toBe('unassigned');
  });

  it('A7 : Attribuer un programme existant à une classe inexistante ou supprimée est rejeté avec une erreur explicite', async () => {
    const repository = new InMemorySchoolClassRepository();
    const createSchoolClass = new CreateSchoolClass(
      repository,
      new SequentialClassIdGenerator(),
    );
    const deleteSchoolClass = new DeleteSchoolClass(repository);
    const assignProgram = new AssignProgram(
      repository,
      new InMemoryProgramCatalog(['program-1']),
    );
    const deleted = await createSchoolClass.execute(
      '4ème A',
      new NoClassDescription(),
    );
    await deleteSchoolClass.execute(deleted.toView().id);

    await new ExpectedErrorAssertion(() =>
      assignProgram.execute('class-999', 'program-1'),
    ).throwsCatalogError('CLASSE_INTROUVABLE', 404);
    await new ExpectedErrorAssertion(() =>
      assignProgram.execute(deleted.toView().id, 'program-1'),
    ).throwsCatalogError('CLASSE_INTROUVABLE', 404);
  });
});
