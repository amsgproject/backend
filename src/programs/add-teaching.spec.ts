import { ExpectedErrorAssertion } from '../../test/support/expected-error-assertion';
import { AddTeaching } from './add-teaching';
import { CreateProgram } from './create-program';
import { GetProgram } from './get-program';
import {
  InMemoryCourseCatalog,
  InMemoryProgramRepository,
  SequentialIdGenerator,
} from './in-memory-program-adapters';
import { ListPrograms } from './list-programs';
import { NoDescription } from './program-description';

describe('AddTeaching', () => {
  it('P15 : Ajouter une matière existante avec un volume horaire valide (ex. "MATH-101", 40 heures) à un programme existant l\'ajoute à ses matières, même si cette matière est déjà présente dans un autre programme (qui reste inchangé)', async () => {
    const repository = new InMemoryProgramRepository();
    const courseCatalog = new InMemoryCourseCatalog(['MATH-101', 'EPS-101']);
    const createProgram = new CreateProgram(
      repository,
      courseCatalog,
      new SequentialIdGenerator(),
    );
    const addTeaching = new AddTeaching(repository, courseCatalog);
    const getProgram = new GetProgram(repository);
    const otherProgram = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [{ courseId: 'MATH-101', annualHours: 60 }],
    );
    const targetProgram = await createProgram.execute(
      'Licence 2',
      new NoDescription(),
      [{ courseId: 'EPS-101', annualHours: 20 }],
    );

    const updated = await addTeaching.execute(
      targetProgram.toView().id,
      'MATH-101',
      40,
    );
    const expectedTargetTeachings = [
      { courseId: 'EPS-101', annualHours: 20 },
      { courseId: 'MATH-101', annualHours: 40 },
    ];

    expect(updated.toView().teachings).toEqual(expectedTargetTeachings);
    expect(
      (await getProgram.execute(targetProgram.toView().id)).toView().teachings,
    ).toEqual(expectedTargetTeachings);
    expect(
      (await getProgram.execute(otherProgram.toView().id)).toView().teachings,
    ).toEqual([{ courseId: 'MATH-101', annualHours: 60 }]);
  });

  it('P16 : Ajouter une matière déjà présente dans le même programme est rejeté avec une erreur explicite, sans altérer les matières ni le volume horaire existant', async () => {
    const repository = new InMemoryProgramRepository();
    const courseCatalog = new InMemoryCourseCatalog(['MATH-101']);
    const createProgram = new CreateProgram(
      repository,
      courseCatalog,
      new SequentialIdGenerator(),
    );
    const addTeaching = new AddTeaching(repository, courseCatalog);
    const getProgram = new GetProgram(repository);
    const program = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [{ courseId: 'MATH-101', annualHours: 60 }],
    );

    await new ExpectedErrorAssertion(() =>
      addTeaching.execute(program.toView().id, 'MATH-101', 30),
    ).throwsCatalogError('MATIERE_DEJA_DANS_PROGRAMME', 409);

    expect(
      (await getProgram.execute(program.toView().id)).toView().teachings,
    ).toEqual([{ courseId: 'MATH-101', annualHours: 60 }]);
  });

  it('P17 : Ajouter une matière existante avec un volume horaire invalide (ex. 0) à un programme existant est rejeté avec une erreur explicite, sans altérer le programme', async () => {
    const repository = new InMemoryProgramRepository();
    const courseCatalog = new InMemoryCourseCatalog(['MATH-101', 'EPS-101']);
    const createProgram = new CreateProgram(
      repository,
      courseCatalog,
      new SequentialIdGenerator(),
    );
    const addTeaching = new AddTeaching(repository, courseCatalog);
    const getProgram = new GetProgram(repository);
    const program = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [{ courseId: 'EPS-101', annualHours: 20 }],
    );

    await new ExpectedErrorAssertion(() =>
      addTeaching.execute(program.toView().id, 'MATH-101', 0),
    ).throwsCatalogError('VOLUME_HORAIRE_INVALIDE', 400);

    expect(
      (await getProgram.execute(program.toView().id)).toView().teachings,
    ).toEqual([{ courseId: 'EPS-101', annualHours: 20 }]);
  });

  it('P18 : Ajouter une matière inconnue du référentiel des matières (ex. "INCONNU-999") à un programme existant est rejeté avec une erreur explicite, sans altérer le programme', async () => {
    const repository = new InMemoryProgramRepository();
    const courseCatalog = new InMemoryCourseCatalog(['MATH-101']);
    const createProgram = new CreateProgram(
      repository,
      courseCatalog,
      new SequentialIdGenerator(),
    );
    const addTeaching = new AddTeaching(repository, courseCatalog);
    const getProgram = new GetProgram(repository);
    const program = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [{ courseId: 'MATH-101', annualHours: 60 }],
    );

    await new ExpectedErrorAssertion(() =>
      addTeaching.execute(program.toView().id, 'INCONNU-999', 20),
    ).throwsCatalogError('MATIERE_INTROUVABLE', 404);

    expect(
      (await getProgram.execute(program.toView().id)).toView().teachings,
    ).toEqual([{ courseId: 'MATH-101', annualHours: 60 }]);
  });

  it('P19 : Ajouter une matière à un programme inexistant est rejeté avec une erreur explicite', async () => {
    const repository = new InMemoryProgramRepository();
    const courseCatalog = new InMemoryCourseCatalog(['MATH-101', 'EPS-101']);
    const createProgram = new CreateProgram(
      repository,
      courseCatalog,
      new SequentialIdGenerator(),
    );
    const addTeaching = new AddTeaching(repository, courseCatalog);
    const listPrograms = new ListPrograms(repository);
    const existing = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [{ courseId: 'EPS-101', annualHours: 20 }],
    );

    await new ExpectedErrorAssertion(() =>
      addTeaching.execute('program-999', 'MATH-101', 40),
    ).throwsCatalogError('PROGRAMME_INTROUVABLE', 404);

    expect(
      (await listPrograms.execute()).map((program) => program.toView()),
    ).toEqual([existing.toView()]);
  });
});
