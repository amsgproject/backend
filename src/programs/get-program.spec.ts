import { ExpectedErrorAssertion } from '../../test/support/expected-error-assertion';
import { CreateProgram } from './create-program';
import { GetProgram } from './get-program';
import {
  InMemoryCourseCatalog,
  InMemoryProgramRepository,
  SequentialIdGenerator,
} from './in-memory-program-adapters';
import { NoDescription, TextDescription } from './program-description';

describe('GetProgram', () => {
  it('P7 : Consulter un programme par son identifiant parmi plusieurs programmes existants retourne exactement le programme correspondant', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog([]),
      new SequentialIdGenerator(),
    );
    const getProgram = new GetProgram(repository);
    await createProgram.execute('Licence 1', new NoDescription(), []);
    const target = await createProgram.execute(
      'Master 1 IA',
      new TextDescription('Parcours IA'),
      [],
    );

    const found = await getProgram.execute(target.toView().id);

    expect(found.toView()).toEqual(target.toView());
  });

  it('P8 : Consulter un programme avec un identifiant inexistant est rejeté avec une erreur explicite', async () => {
    const getProgram = new GetProgram(new InMemoryProgramRepository());

    await new ExpectedErrorAssertion(() =>
      getProgram.execute('program-999'),
    ).throwsCatalogError('PROGRAMME_INTROUVABLE', 404);
  });
});
