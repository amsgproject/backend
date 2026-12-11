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
import { UpdateTeachingHours } from './update-teaching-hours';

describe('UpdateTeachingHours', () => {
  it("P20 : Modifier le volume horaire d'une matière présente dans un programme met à jour son volume horaire annuel sans altérer les autres matières du programme", async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog(['MATH-101', 'EPS-101']),
      new SequentialIdGenerator(),
    );
    const updateTeachingHours = new UpdateTeachingHours(repository);
    const getProgram = new GetProgram(repository);
    const program = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [
        { courseId: 'MATH-101', annualHours: 60 },
        { courseId: 'EPS-101', annualHours: 20 },
      ],
    );

    const updated = await updateTeachingHours.execute(
      program.toView().id,
      'MATH-101',
      80,
    );
    const expectedTeachings = [
      { courseId: 'MATH-101', annualHours: 80 },
      { courseId: 'EPS-101', annualHours: 20 },
    ];

    expect(updated.toView().teachings).toEqual(expectedTeachings);
    expect(
      (await getProgram.execute(program.toView().id)).toView().teachings,
    ).toEqual(expectedTeachings);
  });

  it("P21 : Modifier le volume horaire d'une matière absente du programme est rejeté avec une erreur explicite, sans altérer les matières du programme", async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog(['MATH-101', 'EPS-101']),
      new SequentialIdGenerator(),
    );
    const updateTeachingHours = new UpdateTeachingHours(repository);
    const getProgram = new GetProgram(repository);
    const program = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [{ courseId: 'MATH-101', annualHours: 60 }],
    );

    await new ExpectedErrorAssertion(() =>
      updateTeachingHours.execute(program.toView().id, 'EPS-101', 30),
    ).throwsCatalogError('MATIERE_ABSENTE_DU_PROGRAMME', 404);

    expect(
      (await getProgram.execute(program.toView().id)).toView().teachings,
    ).toEqual([{ courseId: 'MATH-101', annualHours: 60 }]);
  });

  it("P22 : Modifier le volume horaire d'une matière présente avec une valeur invalide (ex. 0) est rejeté avec une erreur explicite, sans altérer le volume horaire précédent", async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog(['MATH-101']),
      new SequentialIdGenerator(),
    );
    const updateTeachingHours = new UpdateTeachingHours(repository);
    const getProgram = new GetProgram(repository);
    const program = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [{ courseId: 'MATH-101', annualHours: 60 }],
    );

    await new ExpectedErrorAssertion(() =>
      updateTeachingHours.execute(program.toView().id, 'MATH-101', 0),
    ).throwsCatalogError('VOLUME_HORAIRE_INVALIDE', 400);

    expect(
      (await getProgram.execute(program.toView().id)).toView().teachings,
    ).toEqual([{ courseId: 'MATH-101', annualHours: 60 }]);
  });

  it("P23 : Modifier le volume horaire d'une matière sur un programme inexistant est rejeté avec une erreur explicite", async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog(['MATH-101']),
      new SequentialIdGenerator(),
    );
    const updateTeachingHours = new UpdateTeachingHours(repository);
    const listPrograms = new ListPrograms(repository);
    const existing = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [{ courseId: 'MATH-101', annualHours: 60 }],
    );

    await new ExpectedErrorAssertion(() =>
      updateTeachingHours.execute('program-999', 'MATH-101', 80),
    ).throwsCatalogError('PROGRAMME_INTROUVABLE', 404);

    expect(
      (await listPrograms.execute()).map((program) => program.toView()),
    ).toEqual([existing.toView()]);
  });
});
