import { ExpectedErrorAssertion } from '../../test/support/expected-error-assertion';
import { CreateProgram } from './create-program';
import { DeleteProgram } from './delete-program';
import { GetProgram } from './get-program';
import {
  InMemoryCourseCatalog,
  InMemoryProgramRepository,
  SequentialIdGenerator,
} from './in-memory-program-adapters';
import { ListPrograms } from './list-programs';
import { NoDescription } from './program-description';

describe('DeleteProgram', () => {
  it("P30 : Supprimer un programme existant le retire de la liste des programmes (il n'est plus consultable), sans affecter les autres programmes", async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog([]),
      new SequentialIdGenerator(),
    );
    const deleteProgram = new DeleteProgram(repository);
    const listPrograms = new ListPrograms(repository);
    const getProgram = new GetProgram(repository);
    const first = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [],
    );
    const second = await createProgram.execute(
      'Licence 2',
      new NoDescription(),
      [],
    );

    const deleted = await deleteProgram.execute(first.toView().id);

    expect(deleted.toView()).toEqual(first.toView());
    expect(
      (await listPrograms.execute()).map((program) => program.toView()),
    ).toEqual([second.toView()]);
    await new ExpectedErrorAssertion(() =>
      getProgram.execute(first.toView().id),
    ).throwsCatalogError('PROGRAMME_INTROUVABLE', 404);
  });

  it('P31 : Supprimer un programme inexistant est rejeté avec une erreur explicite, sans affecter les programmes existants', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog([]),
      new SequentialIdGenerator(),
    );
    const deleteProgram = new DeleteProgram(repository);
    const listPrograms = new ListPrograms(repository);
    const existing = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [],
    );

    await new ExpectedErrorAssertion(() =>
      deleteProgram.execute('program-999'),
    ).throwsCatalogError('PROGRAMME_INTROUVABLE', 404);

    expect(
      (await listPrograms.execute()).map((program) => program.toView()),
    ).toEqual([existing.toView()]);
  });
});
