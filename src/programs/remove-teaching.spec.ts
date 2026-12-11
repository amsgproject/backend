import { ExpectedErrorAssertion } from '../../test/support/expected-error-assertion';
import { CreateProgram } from './create-program';
import { GetProgram } from './get-program';
import {
  InMemoryCourseCatalog,
  InMemoryProgramRepository,
  SequentialIdGenerator,
} from './in-memory-program-adapters';
import { ListPrograms } from './list-programs';
import { NoDescription } from './program-description';
import { RemoveTeaching } from './remove-teaching';

describe('RemoveTeaching', () => {
  it('P24 : Retirer une matière présente dans un programme la supprime du programme tout en conservant les autres matières intactes', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog(['MATH-101', 'EPS-101']),
      new SequentialIdGenerator(),
    );
    const removeTeaching = new RemoveTeaching(repository);
    const getProgram = new GetProgram(repository);
    const program = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [
        { courseId: 'MATH-101', annualHours: 60 },
        { courseId: 'EPS-101', annualHours: 20 },
      ],
    );

    const updated = await removeTeaching.execute(
      program.toView().id,
      'MATH-101',
    );
    const expectedTeachings = [{ courseId: 'EPS-101', annualHours: 20 }];

    expect(updated.toView().teachings).toEqual(expectedTeachings);
    expect(
      (await getProgram.execute(program.toView().id)).toView().teachings,
    ).toEqual(expectedTeachings);
  });

  it('P25 : Retirer une matière absente du programme est rejeté avec une erreur explicite, sans altérer les matières du programme', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog(['MATH-101', 'EPS-101']),
      new SequentialIdGenerator(),
    );
    const removeTeaching = new RemoveTeaching(repository);
    const getProgram = new GetProgram(repository);
    const program = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [{ courseId: 'MATH-101', annualHours: 60 }],
    );

    await new ExpectedErrorAssertion(() =>
      removeTeaching.execute(program.toView().id, 'EPS-101'),
    ).throwsCatalogError('MATIERE_ABSENTE_DU_PROGRAMME', 404);

    expect(
      (await getProgram.execute(program.toView().id)).toView().teachings,
    ).toEqual([{ courseId: 'MATH-101', annualHours: 60 }]);
  });

  it("P26 : Retirer une matière d'un programme inexistant est rejeté avec une erreur explicite", async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog(['MATH-101']),
      new SequentialIdGenerator(),
    );
    const removeTeaching = new RemoveTeaching(repository);
    const listPrograms = new ListPrograms(repository);
    const existing = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [{ courseId: 'MATH-101', annualHours: 60 }],
    );

    await new ExpectedErrorAssertion(() =>
      removeTeaching.execute('program-999', 'MATH-101'),
    ).throwsCatalogError('PROGRAMME_INTROUVABLE', 404);

    expect(
      (await listPrograms.execute()).map((program) => program.toView()),
    ).toEqual([existing.toView()]);
  });
});
