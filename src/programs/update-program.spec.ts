import { ExpectedErrorAssertion } from '../../test/support/expected-error-assertion';
import { CreateProgram } from './create-program';
import { GetProgram } from './get-program';
import {
  InMemoryCourseCatalog,
  InMemoryProgramRepository,
  SequentialIdGenerator,
} from './in-memory-program-adapters';
import { ListPrograms } from './list-programs';
import { NoDescription, TextDescription } from './program-description';
import { UpdateProgram } from './update-program';

describe('UpdateProgram', () => {
  it('P27 : Modifier le libellé et la description d\'un programme existant met à jour le libellé (nettoyé des espaces superflus, ex. "  Master 2 IA  " → "Master 2 IA") et la description telle que fournie, sans altérer son identifiant ni ses matières', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog(['MATH-101']),
      new SequentialIdGenerator(),
    );
    const updateProgram = new UpdateProgram(repository);
    const getProgram = new GetProgram(repository);
    const program = await createProgram.execute(
      'Master 1 IA',
      new NoDescription(),
      [{ courseId: 'MATH-101', annualHours: 60 }],
    );
    const programId = program.toView().id;

    const updated = await updateProgram.execute(
      programId,
      '  Master 2 IA  ',
      new TextDescription('  Parcours IA avancé  '),
    );
    const reloadedView = (await getProgram.execute(programId)).toView();

    expect(updated.toView().id).toBe(programId);
    expect(updated.toView().title).toBe('Master 2 IA');
    expect(updated.toView().description.orElse('FALLBACK')).toBe(
      '  Parcours IA avancé  ',
    );
    expect(updated.toView().teachings).toEqual([
      { courseId: 'MATH-101', annualHours: 60 },
    ]);
    expect(reloadedView).toEqual(updated.toView());
  });

  it('P28 : Modifier un programme avec un libellé vide ou composé uniquement d\'espaces (ex. "   ") est rejeté avec une erreur explicite, sans altérer le programme existant', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog([]),
      new SequentialIdGenerator(),
    );
    const updateProgram = new UpdateProgram(repository);
    const getProgram = new GetProgram(repository);
    const program = await createProgram.execute(
      'Master 1 IA',
      new TextDescription('Description initiale'),
      [],
    );
    const programId = program.toView().id;

    await new ExpectedErrorAssertion(() =>
      updateProgram.execute(programId, '', new NoDescription()),
    ).throwsCatalogError('LIBELLE_PROGRAMME_INVALIDE', 400);

    await new ExpectedErrorAssertion(() =>
      updateProgram.execute(programId, '   ', new NoDescription()),
    ).throwsCatalogError('LIBELLE_PROGRAMME_INVALIDE', 400);

    const unchanged = (await getProgram.execute(programId)).toView();
    expect(unchanged.title).toBe('Master 1 IA');
    expect(unchanged.description.orElse('')).toBe('Description initiale');
  });

  it('P29 : Modifier un programme inexistant est rejeté avec une erreur explicite', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog([]),
      new SequentialIdGenerator(),
    );
    const updateProgram = new UpdateProgram(repository);
    const listPrograms = new ListPrograms(repository);
    const existing = await createProgram.execute(
      'Master 1 IA',
      new TextDescription('Description initiale'),
      [],
    );

    await new ExpectedErrorAssertion(() =>
      updateProgram.execute('program-999', 'Master 2 IA', new NoDescription()),
    ).throwsCatalogError('PROGRAMME_INTROUVABLE', 404);

    expect(
      (await listPrograms.execute()).map((program) => program.toView()),
    ).toEqual([existing.toView()]);
  });
});
