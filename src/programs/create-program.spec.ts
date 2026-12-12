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

describe('CreateProgram', () => {
  it('P2 : Créer un programme avec uniquement un libellé (ex. "Licence 1 Informatique", sans description ni matières) permet de le retrouver dans la liste avec un identifiant, son libellé, sans description et sans matières', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog([]),
      new SequentialIdGenerator(),
    );
    const listPrograms = new ListPrograms(repository);

    const created = await createProgram.execute(
      'Licence 1 Informatique',
      new NoDescription(),
      [],
    );
    const createdView = created.toView();
    const listedViews = (await listPrograms.execute()).map((program) =>
      program.toView(),
    );

    expect(createdView.id).toBe('program-1');
    expect(createdView.title).toBe('Licence 1 Informatique');
    expect(createdView.description.orElse('NO_DESCRIPTION')).toBe(
      'NO_DESCRIPTION',
    );
    expect(
      createdView.description.fold(
        () => 'ABSENT',
        (text) => `TEXT:${text}`,
      ),
    ).toBe('ABSENT');
    expect(createdView.teachings).toEqual([]);
    expect(listedViews).toEqual([createdView]);
  });

  it('P3 : Créer un programme avec un autre libellé et une description (ex. "Master 1 IA", "Parcours intelligence artificielle") enregistre et restitue exactement ce libellé et cette description telle que fournie', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog([]),
      new SequentialIdGenerator(),
    );
    const listPrograms = new ListPrograms(repository);

    const created = await createProgram.execute(
      'Master 1 IA',
      new TextDescription('Parcours intelligence artificielle'),
      [],
    );
    const listedViews = (await listPrograms.execute()).map((program) =>
      program.toView(),
    );

    expect(created.toView().title).toBe('Master 1 IA');
    expect(created.toView().description.orElse('FALLBACK')).toBe(
      'Parcours intelligence artificielle',
    );
    expect(
      created.toView().description.fold(
        () => 'ABSENT',
        (text) => `TEXT:${text}`,
      ),
    ).toBe('TEXT:Parcours intelligence artificielle');
    expect(listedViews).toEqual([created.toView()]);
  });

  it('P4 : Créer un programme dont le libellé comporte des espaces superflus en début et fin (ex. "  Licence 2 Maths  ") enregistre le libellé nettoyé ("Licence 2 Maths")', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog([]),
      new SequentialIdGenerator(),
    );
    const listPrograms = new ListPrograms(repository);

    const created = await createProgram.execute(
      '  Licence 2 Maths  ',
      new NoDescription(),
      [],
    );

    expect(created.toView().title).toBe('Licence 2 Maths');
    expect((await listPrograms.execute())[0].toView().title).toBe(
      'Licence 2 Maths',
    );
  });

  it('P5 : Créer un programme avec un libellé vide ou composé uniquement d\'espaces (ex. "   ") est rejeté avec une erreur explicite et aucun programme n\'est enregistré', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog([]),
      new SequentialIdGenerator(),
    );
    const listPrograms = new ListPrograms(repository);

    await new ExpectedErrorAssertion(() =>
      createProgram.execute('', new NoDescription(), []),
    ).throwsCatalogError('LIBELLE_PROGRAMME_INVALIDE', 400);

    await new ExpectedErrorAssertion(() =>
      createProgram.execute('   ', new NoDescription(), []),
    ).throwsCatalogError('LIBELLE_PROGRAMME_INVALIDE', 400);

    expect(await listPrograms.execute()).toEqual([]);
  });

  it('P6 : Créer deux programmes successifs portant le même libellé (ex. deux "Licence 1") attribue un identifiant distinct à chacun et les retourne tous les deux dans la liste', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog([]),
      new SequentialIdGenerator(),
    );
    const listPrograms = new ListPrograms(repository);

    const first = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [],
    );
    const second = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [],
    );
    const listedViews = (await listPrograms.execute()).map((program) =>
      program.toView(),
    );

    expect(first.toView().id).toBe('program-1');
    expect(second.toView().id).toBe('program-2');
    expect(listedViews).toEqual([first.toView(), second.toView()]);
  });

  it('P9 : Créer un programme avec des matières existantes dans le référentiel (ex. "MATH-101" à 60 heures et "EPS-101" à 1 heure) enregistre le programme avec l\'ensemble de ces matières et leurs volumes horaires annuels', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog(['MATH-101', 'EPS-101']),
      new SequentialIdGenerator(),
    );
    const getProgram = new GetProgram(repository);

    const created = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [
        { courseId: 'MATH-101', annualHours: 60 },
        { courseId: 'EPS-101', annualHours: 1 },
      ],
    );
    const expectedTeachings = [
      { courseId: 'MATH-101', annualHours: 60 },
      { courseId: 'EPS-101', annualHours: 1 },
    ];

    expect(created.toView().teachings).toEqual(expectedTeachings);
    expect(
      (await getProgram.execute(created.toView().id)).toView().teachings,
    ).toEqual(expectedTeachings);
  });

  it("P10 : Créer un programme contenant une matière valide suivie d'une matière au volume horaire égal à 0 est rejeté avec une erreur explicite, sans créer de programme partiel", async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog(['MATH-101', 'EPS-101']),
      new SequentialIdGenerator(),
    );
    const listPrograms = new ListPrograms(repository);

    await new ExpectedErrorAssertion(() =>
      createProgram.execute('Licence 1', new NoDescription(), [
        { courseId: 'MATH-101', annualHours: 60 },
        { courseId: 'EPS-101', annualHours: 0 },
      ]),
    ).throwsCatalogError('VOLUME_HORAIRE_INVALIDE', 400);

    expect(await listPrograms.execute()).toEqual([]);
  });

  it('P11 : Créer un programme contenant une matière au volume horaire négatif (ex. -5) est rejeté avec une erreur explicite, sans créer de programme partiel', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog(['MATH-101']),
      new SequentialIdGenerator(),
    );
    const listPrograms = new ListPrograms(repository);

    await new ExpectedErrorAssertion(() =>
      createProgram.execute('Licence 1', new NoDescription(), [
        { courseId: 'MATH-101', annualHours: -5 },
      ]),
    ).throwsCatalogError('VOLUME_HORAIRE_INVALIDE', 400);

    expect(await listPrograms.execute()).toEqual([]);
  });

  it('P12 : Créer un programme contenant une matière au volume horaire non entier (ex. 12.5) est rejeté avec une erreur explicite, sans créer de programme partiel', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog(['MATH-101']),
      new SequentialIdGenerator(),
    );
    const listPrograms = new ListPrograms(repository);

    await new ExpectedErrorAssertion(() =>
      createProgram.execute('Licence 1', new NoDescription(), [
        { courseId: 'MATH-101', annualHours: 12.5 },
      ]),
    ).throwsCatalogError('VOLUME_HORAIRE_INVALIDE', 400);

    expect(await listPrograms.execute()).toEqual([]);
  });

  it('P13 : Créer un programme contenant deux fois la même matière (ex. "MATH-101" 60h puis "MATH-101" 30h) est rejeté avec une erreur explicite, sans créer de programme partiel', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog(['MATH-101']),
      new SequentialIdGenerator(),
    );
    const listPrograms = new ListPrograms(repository);

    await new ExpectedErrorAssertion(() =>
      createProgram.execute('Licence 1', new NoDescription(), [
        { courseId: 'MATH-101', annualHours: 60 },
        { courseId: 'MATH-101', annualHours: 30 },
      ]),
    ).throwsCatalogError('MATIERE_DEJA_DANS_PROGRAMME', 409);

    expect(await listPrograms.execute()).toEqual([]);
  });

  it('P14 : Créer un programme contenant une matière valide suivie d\'une matière inconnue du référentiel des matières (ex. "INCONNU-999") est rejeté avec une erreur explicite, sans créer de programme partiel', async () => {
    const repository = new InMemoryProgramRepository();
    const createProgram = new CreateProgram(
      repository,
      new InMemoryCourseCatalog(['MATH-101']),
      new SequentialIdGenerator(),
    );
    const listPrograms = new ListPrograms(repository);

    await new ExpectedErrorAssertion(() =>
      createProgram.execute('Licence 1', new NoDescription(), [
        { courseId: 'MATH-101', annualHours: 60 },
        { courseId: 'INCONNU-999', annualHours: 20 },
      ]),
    ).throwsCatalogError('MATIERE_INTROUVABLE', 404);

    expect(await listPrograms.execute()).toEqual([]);
    const validAfterRejection = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [{ courseId: 'MATH-101', annualHours: 60 }],
    );
    expect(validAfterRejection.toView().id).toBe('program-1');
  });
});
