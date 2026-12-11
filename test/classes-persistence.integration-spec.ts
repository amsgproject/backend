import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AssignProgram } from '../src/classes/assign-program';
import {
  NoClassDescription,
  TextClassDescription,
} from '../src/classes/class-description';
import { ClassesModule } from '../src/classes/classes.module';
import { CreateSchoolClass } from '../src/classes/create-school-class';
import { DeleteSchoolClass } from '../src/classes/delete-school-class';
import { GetClassProgram } from '../src/classes/get-class-program';
import { ListClassesByProgram } from '../src/classes/list-classes-by-program';
import { ListSchoolClassesPage } from '../src/classes/list-school-classes-page';
import { SchoolClassOrmEntity } from '../src/classes/persistence/school-class.orm-entity';
import { UnassignProgram } from '../src/classes/unassign-program';
import { UpdateSchoolClass } from '../src/classes/update-school-class';
import { CommunModule } from '../src/commun/commun.module';
import { CreateProgram } from '../src/programs/create-program';
import { DeleteProgram } from '../src/programs/delete-program';
import { NoDescription } from '../src/programs/program-description';
import { ExpectedErrorAssertion } from './support/expected-error-assertion';
import {
  PostgresTestContainer,
  RunningPostgresTestContainer,
} from './support/postgres-testcontainer';

describe('Classes TypeORM Persistence (Testcontainers PostgreSQL)', () => {
  let postgres: RunningPostgresTestContainer;
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let createSchoolClass: CreateSchoolClass;
  let updateSchoolClass: UpdateSchoolClass;
  let deleteSchoolClass: DeleteSchoolClass;
  let listSchoolClassesPage: ListSchoolClassesPage;
  let assignProgram: AssignProgram;
  let unassignProgram: UnassignProgram;
  let getClassProgram: GetClassProgram;
  let listClassesByProgram: ListClassesByProgram;
  let createProgram: CreateProgram;
  let deleteProgram: DeleteProgram;

  beforeAll(async () => {
    postgres = await new PostgresTestContainer().start();

    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot(postgres.typeOrmOptions()),
        CommunModule,
        ClassesModule,
      ],
    }).compile();

    dataSource = moduleRef.get(DataSource);
    createSchoolClass = moduleRef.get(CreateSchoolClass);
    updateSchoolClass = moduleRef.get(UpdateSchoolClass);
    deleteSchoolClass = moduleRef.get(DeleteSchoolClass);
    listSchoolClassesPage = moduleRef.get(ListSchoolClassesPage);
    assignProgram = moduleRef.get(AssignProgram);
    unassignProgram = moduleRef.get(UnassignProgram);
    getClassProgram = moduleRef.get(GetClassProgram);
    listClassesByProgram = moduleRef.get(ListClassesByProgram);
    createProgram = moduleRef.get(CreateProgram, { strict: false });
    deleteProgram = moduleRef.get(DeleteProgram, { strict: false });
  }, 120_000);

  afterAll(async () => {
    await moduleRef?.close();
    await postgres?.stop();
  });

  beforeEach(async () => {
    await dataSource.query(
      'TRUNCATE TABLE classes, program_teachings, programs CASCADE',
    );
  });

  it("crée, modifie, liste et supprime logiquement une classe, puis libère son nom grâce à l'index unique partiel", async () => {
    const created = await createSchoolClass.execute(
      '4ème A',
      new TextClassDescription('Section bilingue'),
    );
    const classId = created.toView().id;

    await new ExpectedErrorAssertion(() =>
      createSchoolClass.execute('  4ÈME a  ', new NoClassDescription()),
    ).throwsCatalogError('CLASSE_NOM_DEJA_UTILISE', 409);

    const updated = await updateSchoolClass.execute(
      classId,
      '4ème B',
      new NoClassDescription(),
    );
    expect(updated.toView().name).toBe('4ème B');

    const page = await listSchoolClassesPage.execute(1, 10);
    expect(page.total).toBe(1);
    expect(page.elements[0].toView().description.orElse('aucune')).toBe(
      'aucune',
    );

    await deleteSchoolClass.execute(classId);
    const softDeleted = await dataSource
      .getRepository(SchoolClassOrmEntity)
      .createQueryBuilder('c')
      .withDeleted()
      .where('c.id = :id AND c.deleted_at IS NOT NULL', { id: classId })
      .getCount();
    expect(softDeleted).toBe(1);

    const recreated = await createSchoolClass.execute(
      '4ème B',
      new NoClassDescription(),
    );
    expect(recreated.toView().id).not.toBe(classId);
  });

  it('attribue, consulte, retire puis réattribue un programme en persistant l’état sans null', async () => {
    const programOne = await createProgram.execute(
      'Programme 1',
      new NoDescription(),
      [],
    );
    const programTwo = await createProgram.execute(
      'Programme 2',
      new NoDescription(),
      [],
    );
    const fourthA = await createSchoolClass.execute(
      '4ème A',
      new NoClassDescription(),
    );
    const classId = fourthA.toView().id;
    const stateOf = async (): Promise<string> =>
      (await getClassProgram.execute(classId)).fold(
        () => 'unassigned',
        (programId) => programId,
      );

    expect(await stateOf()).toBe('unassigned');

    await assignProgram.execute(classId, programOne.toView().id);
    expect(await stateOf()).toBe(programOne.toView().id);

    await new ExpectedErrorAssertion(() =>
      assignProgram.execute(classId, programTwo.toView().id),
    ).throwsCatalogError('CLASSE_A_DEJA_UN_PROGRAMME', 409);

    await unassignProgram.execute(classId);
    expect(await stateOf()).toBe('unassigned');

    await new ExpectedErrorAssertion(() =>
      unassignProgram.execute(classId),
    ).throwsCatalogError('CLASSE_SANS_PROGRAMME', 409);

    await assignProgram.execute(classId, programTwo.toView().id);
    expect(await stateOf()).toBe(programTwo.toView().id);

    const rows = await dataSource.query<
      ReadonlyArray<{
        has_assigned_program: boolean;
        assigned_program_id: string;
      }>
    >(
      'SELECT has_assigned_program, assigned_program_id FROM classes WHERE id = $1',
      [classId],
    );
    expect(rows[0]).toEqual({
      has_assigned_program: true,
      assigned_program_id: programTwo.toView().id,
    });
  });

  it('rejette un programme inconnu ou supprimé logiquement via le module programmes', async () => {
    const program = await createProgram.execute(
      'Programme supprimé',
      new NoDescription(),
      [],
    );
    await deleteProgram.execute(program.toView().id);
    const fourthA = await createSchoolClass.execute(
      '4ème A',
      new NoClassDescription(),
    );

    await new ExpectedErrorAssertion(() =>
      assignProgram.execute(fourthA.toView().id, program.toView().id),
    ).throwsCatalogError('PROGRAMME_INTROUVABLE', 404);
    await new ExpectedErrorAssertion(() =>
      listClassesByProgram.execute(program.toView().id, 1, 10),
    ).throwsCatalogError('PROGRAMME_INTROUVABLE', 404);
  });

  it('liste uniquement les classes actives qui suivent un programme, paginées', async () => {
    const programOne = await createProgram.execute(
      'Programme 1',
      new NoDescription(),
      [],
    );
    const programTwo = await createProgram.execute(
      'Programme 2',
      new NoDescription(),
      [],
    );
    const fourthA = await createSchoolClass.execute(
      '4ème A',
      new NoClassDescription(),
    );
    const fourthB = await createSchoolClass.execute(
      '4ème B',
      new NoClassDescription(),
    );
    const fourthD = await createSchoolClass.execute(
      '4ème D',
      new NoClassDescription(),
    );
    const thirdA = await createSchoolClass.execute(
      '3ème A',
      new NoClassDescription(),
    );
    await createSchoolClass.execute('4ème C', new NoClassDescription());
    const fifthA = await createSchoolClass.execute(
      '5ème A',
      new NoClassDescription(),
    );

    await assignProgram.execute(fourthA.toView().id, programOne.toView().id);
    await assignProgram.execute(fourthB.toView().id, programOne.toView().id);
    await assignProgram.execute(fourthD.toView().id, programOne.toView().id);
    await unassignProgram.execute(fourthD.toView().id);
    await assignProgram.execute(thirdA.toView().id, programTwo.toView().id);
    await assignProgram.execute(fifthA.toView().id, programOne.toView().id);
    await deleteSchoolClass.execute(fifthA.toView().id);

    const page = await listClassesByProgram.execute(
      programOne.toView().id,
      1,
      10,
    );
    expect(
      page.elements.map((schoolClass) => schoolClass.toView().name),
    ).toEqual(['4ème A', '4ème B']);
    expect(page.total).toBe(2);

    const secondPage = await listClassesByProgram.execute(
      programOne.toView().id,
      2,
      1,
    );
    expect(
      secondPage.elements.map((schoolClass) => schoolClass.toView().name),
    ).toEqual(['4ème B']);
    expect(secondPage.total).toBe(2);
  });
});
