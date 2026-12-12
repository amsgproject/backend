import { ExpectedErrorAssertion } from '../../test/support/expected-error-assertion';
import { AssignProgram } from './assign-program';
import { NoClassDescription } from './class-description';
import { CreateSchoolClass } from './create-school-class';
import { DeleteSchoolClass } from './delete-school-class';
import {
  InMemoryProgramCatalog,
  InMemorySchoolClassRepository,
  SequentialClassIdGenerator,
} from './in-memory-school-class-adapters';
import { ListClassesByProgram } from './list-classes-by-program';
import { UnassignProgram } from './unassign-program';

describe('ListClassesByProgram', () => {
  it("A12 : Consulter la liste des classes qui suivent un programme existant qu'aucune classe ne suit encore retourne une liste vide", async () => {
    const repository = new InMemorySchoolClassRepository();
    const createSchoolClass = new CreateSchoolClass(
      repository,
      new SequentialClassIdGenerator(),
    );
    const listClassesByProgram = new ListClassesByProgram(
      repository,
      new InMemoryProgramCatalog(['program-1']),
    );
    await createSchoolClass.execute('4ème C', new NoClassDescription());

    const page = await listClassesByProgram.execute('program-1', 1, 20);

    expect(page.elements).toEqual([]);
    expect(page.total).toBe(0);
  });

  it('A13 : Consulter la liste des classes qui suivent Programme 1 retourne uniquement les classes actives qui le suivent (ni celle dont le programme a été retiré, ni celle sur Programme 2, ni celle sans programme)', async () => {
    const repository = new InMemorySchoolClassRepository();
    const createSchoolClass = new CreateSchoolClass(
      repository,
      new SequentialClassIdGenerator(),
    );
    const programs = new InMemoryProgramCatalog(['program-1', 'program-2']);
    const assignProgram = new AssignProgram(repository, programs);
    const unassignProgram = new UnassignProgram(repository);
    const listClassesByProgram = new ListClassesByProgram(repository, programs);
    const [fourthA, fourthB, fourthD, thirdA] = await Promise.all(
      ['4ème A', '4ème B', '4ème D', '3ème A', '4ème C'].map((name) =>
        createSchoolClass.execute(name, new NoClassDescription()),
      ),
    );
    await assignProgram.execute(fourthA.toView().id, 'program-1');
    await assignProgram.execute(fourthB.toView().id, 'program-1');
    await assignProgram.execute(fourthD.toView().id, 'program-1');
    await unassignProgram.execute(fourthD.toView().id);
    await assignProgram.execute(thirdA.toView().id, 'program-2');

    const page = await listClassesByProgram.execute('program-1', 1, 20);

    expect(
      page.elements.map((schoolClass) => schoolClass.toView().name),
    ).toEqual(['4ème A', '4ème B']);
    expect(page.total).toBe(2);
  });

  it('A14 : Après suppression logique de 4ème A, consulter la liste des classes qui suivent Programme 1 ne retourne plus que 4ème B', async () => {
    const repository = new InMemorySchoolClassRepository();
    const createSchoolClass = new CreateSchoolClass(
      repository,
      new SequentialClassIdGenerator(),
    );
    const programs = new InMemoryProgramCatalog(['program-1']);
    const assignProgram = new AssignProgram(repository, programs);
    const deleteSchoolClass = new DeleteSchoolClass(repository);
    const listClassesByProgram = new ListClassesByProgram(repository, programs);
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

    await deleteSchoolClass.execute(fourthA.toView().id);
    const page = await listClassesByProgram.execute('program-1', 1, 20);

    expect(
      page.elements.map((schoolClass) => schoolClass.toView().name),
    ).toEqual(['4ème B']);
    expect(page.total).toBe(1);
  });

  it('A15 : Consulter la liste des classes qui suivent un programme inexistant est rejeté avec une erreur explicite', async () => {
    const repository = new InMemorySchoolClassRepository();
    const listClassesByProgram = new ListClassesByProgram(
      repository,
      new InMemoryProgramCatalog(['program-1']),
    );

    await new ExpectedErrorAssertion(() =>
      listClassesByProgram.execute('program-999', 1, 20),
    ).throwsCatalogError('PROGRAMME_INTROUVABLE', 404);
  });

  it('Contrat de pagination : la consultation des classes qui suivent un programme retourne la page demandée et le total des classes qui le suivent', async () => {
    const repository = new InMemorySchoolClassRepository();
    const createSchoolClass = new CreateSchoolClass(
      repository,
      new SequentialClassIdGenerator(),
    );
    const programs = new InMemoryProgramCatalog(['program-1']);
    const assignProgram = new AssignProgram(repository, programs);
    const listClassesByProgram = new ListClassesByProgram(repository, programs);
    const created = await Promise.all(
      ['4ème A', '4ème B', '4ème C', '4ème D', '4ème E'].map((name) =>
        createSchoolClass.execute(name, new NoClassDescription()),
      ),
    );
    await Promise.all(
      created.map((schoolClass) =>
        assignProgram.execute(schoolClass.toView().id, 'program-1'),
      ),
    );

    const page = await listClassesByProgram.execute('program-1', 2, 2);

    expect(
      page.elements.map((schoolClass) => schoolClass.toView().name),
    ).toEqual(['4ème C', '4ème D']);
    expect(page.total).toBe(5);
  });
});
