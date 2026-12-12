import { CreateProgram } from './create-program';
import {
  InMemoryCourseCatalog,
  InMemoryProgramRepository,
  SequentialIdGenerator,
} from './in-memory-program-adapters';
import { ListProgramsPage } from './list-programs-page';
import { NoDescription } from './program-description';

describe('ListProgramsPage', () => {
  it('retourne une page de programmes paginée avec le total exact', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog([]),
      new SequentialIdGenerator(),
    );
    const listProgramsPage = new ListProgramsPage(repository);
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
    await createProgram.execute('Licence 3', new NoDescription(), []);

    const pageOne = await listProgramsPage.execute(1, 2);
    const pageTwo = await listProgramsPage.execute(2, 2);

    expect(pageOne.total).toBe(3);
    expect(pageOne.elements.map((program) => program.toView())).toEqual([
      first.toView(),
      second.toView(),
    ]);
    expect(pageTwo.total).toBe(3);
    expect(pageTwo.elements).toHaveLength(1);
    expect(pageTwo.elements[0].toView().title).toBe('Licence 3');
  });

  it('charge par lot les enseignements des programmes demandés', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog(['MATH-101']),
      new SequentialIdGenerator(),
    );
    const created = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [{ courseId: 'MATH-101', annualHours: 60 }],
    );

    const byProgram = await repository.findTeachingsByProgramIds([
      created.toView().id,
      'program-unknown',
    ]);

    expect(byProgram.get(created.toView().id)).toEqual([
      { courseId: 'MATH-101', annualHours: 60 },
    ]);
    expect(byProgram.get('program-unknown')).toEqual([]);
  });
});
