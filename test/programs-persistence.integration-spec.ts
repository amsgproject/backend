import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CommonModule } from '../src/commun/commun.module';
import { Course } from '../src/courses/entities/course.entity';
import { AddTeaching } from '../src/programs/add-teaching';
import { CreateProgram } from '../src/programs/create-program';
import { DeleteProgram } from '../src/programs/delete-program';
import { GetProgram } from '../src/programs/get-program';
import { ListPrograms } from '../src/programs/list-programs';
import { ListProgramsPage } from '../src/programs/list-programs-page';
import {
  ProgramOrmEntity,
  TeachingOrmEntity,
} from '../src/programs/persistence/program.orm-entity';
import { TypeOrmProgramRepository } from '../src/programs/persistence/typeorm-program-repository';
import {
  NoDescription,
  TextDescription,
} from '../src/programs/program-description';
import { ProgramsModule } from '../src/programs/programs.module';
import { RemoveTeaching } from '../src/programs/remove-teaching';
import { UpdateProgram } from '../src/programs/update-program';
import { UpdateTeachingHours } from '../src/programs/update-teaching-hours';
import { ExpectedErrorAssertion } from './support/expected-error-assertion';
import {
  PostgresTestContainer,
  RunningPostgresTestContainer,
} from './support/postgres-testcontainer';

interface SoftDeleteCountRow {
  readonly count: string;
}

describe('Programs TypeORM Persistence (Testcontainers PostgreSQL)', () => {
  let postgres: RunningPostgresTestContainer;
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let createProgram: CreateProgram;
  let listPrograms: ListPrograms;
  let listProgramsPage: ListProgramsPage;
  let getProgram: GetProgram;
  let addTeaching: AddTeaching;
  let updateTeachingHours: UpdateTeachingHours;
  let removeTeaching: RemoveTeaching;
  let updateProgram: UpdateProgram;
  let deleteProgram: DeleteProgram;
  let repository: TypeOrmProgramRepository;

  beforeAll(async () => {
    postgres = await new PostgresTestContainer().start();

    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot(postgres.typeOrmOptions()),
        CommonModule,
        ProgramsModule,
      ],
    }).compile();

    dataSource = moduleRef.get(DataSource);
    createProgram = moduleRef.get(CreateProgram);
    listPrograms = moduleRef.get(ListPrograms);
    listProgramsPage = moduleRef.get(ListProgramsPage);
    getProgram = moduleRef.get(GetProgram);
    addTeaching = moduleRef.get(AddTeaching);
    updateTeachingHours = moduleRef.get(UpdateTeachingHours);
    removeTeaching = moduleRef.get(RemoveTeaching);
    updateProgram = moduleRef.get(UpdateProgram);
    deleteProgram = moduleRef.get(DeleteProgram);
    repository = moduleRef.get(TypeOrmProgramRepository);

    const courseRepo = dataSource.getRepository(Course);
    await courseRepo.save([
      courseRepo.create({
        title: 'Algorithmique',
        description: 'Structures de données',
      }),
      courseRepo.create({
        title: 'Bases de données',
        description: 'SQL et PostgreSQL',
      }),
      courseRepo.create({
        title: 'Architecture logicielle',
        description: 'SOLID et TDD',
      }),
    ]);
  });

  afterAll(async () => {
    await moduleRef.close();
    await postgres.stop();
  });

  beforeEach(async () => {
    await dataSource.query('TRUNCATE TABLE program_teachings, programs');
  });

  it('persiste, consulte, pagine et préserve les descriptions exactes dans PostgreSQL', async () => {
    const first = await createProgram.execute(
      '  Licence 1 Info  ',
      new NoDescription(),
      [{ courseId: '1', annualHours: 60 }],
    );
    const second = await createProgram.execute(
      'Master 1 IA',
      new TextDescription('  Description brute conservée  '),
      [
        { courseId: '1', annualHours: 40 },
        { courseId: '2', annualHours: 30 },
      ],
    );

    const all = await listPrograms.execute();
    const pageOne = await listProgramsPage.execute(1, 1);
    const pageTwo = await listProgramsPage.execute(2, 1);
    const loadedSecond = await getProgram.execute(second.toView().id);

    expect(all.map((p) => p.toView().title)).toEqual([
      'Licence 1 Info',
      'Master 1 IA',
    ]);
    expect(all[0].toView().description.orElse('ABSENT')).toBe('ABSENT');
    expect(loadedSecond.toView().description.orElse('ABSENT')).toBe(
      '  Description brute conservée  ',
    );
    expect(loadedSecond.toView().teachings).toEqual([
      { courseId: '1', annualHours: 40 },
      { courseId: '2', annualHours: 30 },
    ]);
    expect(pageOne.total).toBe(2);
    expect(pageOne.elements).toHaveLength(1);
    expect(pageTwo.elements).toHaveLength(1);
    expect(pageTwo.elements[0].toView().id).toBe(second.toView().id);
    expect(first.toView().id).not.toBe(second.toView().id);
  });

  it('rejette un cours inconnu ou un identifiant non numérique sans créer de ligne en base', async () => {
    await new ExpectedErrorAssertion(() =>
      createProgram.execute('Licence 1', new NoDescription(), [
        { courseId: '999', annualHours: 20 },
      ]),
    ).throwsCatalogError('MATIERE_INTROUVABLE', 404);

    await new ExpectedErrorAssertion(() =>
      createProgram.execute('Licence 1', new NoDescription(), [
        { courseId: 'MATH-101', annualHours: 20 },
      ]),
    ).throwsCatalogError('MATIERE_INTROUVABLE', 404);

    expect(await listPrograms.execute()).toEqual([]);
  });

  it('gère ajout, modification, soft delete et ré-ajout grâce à l’index unique partiel PostgreSQL', async () => {
    const created = await createProgram.execute(
      'Master 1 GL',
      new NoDescription(),
      [{ courseId: '1', annualHours: 50 }],
    );
    const programId = created.toView().id;

    await addTeaching.execute(programId, '2', 30);
    await updateTeachingHours.execute(programId, '1', 75);
    await removeTeaching.execute(programId, '2');

    const softDeletedTeachings = await dataSource.query<SoftDeleteCountRow[]>(
      'SELECT COUNT(*)::text AS count FROM program_teachings WHERE program_id = $1 AND course_id = $2 AND deleted_at IS NOT NULL',
      [programId, '2'],
    );
    expect(softDeletedTeachings[0].count).toBe('1');

    const reAdded = await addTeaching.execute(programId, '2', 45);
    expect(reAdded.toView().teachings).toEqual([
      { courseId: '1', annualHours: 75 },
      { courseId: '2', annualHours: 45 },
    ]);
  });

  it('charge par lot les enseignements via findTeachingsByProgramIds (DataLoader)', async () => {
    const first = await createProgram.execute(
      'Programme A',
      new NoDescription(),
      [{ courseId: '1', annualHours: 25 }],
    );
    const second = await createProgram.execute(
      'Programme B',
      new NoDescription(),
      [
        { courseId: '2', annualHours: 35 },
        { courseId: '3', annualHours: 15 },
      ],
    );

    const emptyBatch = await repository.findTeachingsByProgramIds([]);
    const batch = await repository.findTeachingsByProgramIds([
      first.toView().id,
      second.toView().id,
    ]);

    expect(emptyBatch.size).toBe(0);
    expect(batch.get(first.toView().id)).toEqual([
      { courseId: '1', annualHours: 25 },
    ]);
    expect(batch.get(second.toView().id)).toEqual([
      { courseId: '2', annualHours: 35 },
      { courseId: '3', annualHours: 15 },
    ]);
  });

  it('modifie un programme puis le supprime logiquement avec sa maquette en transaction', async () => {
    const created = await createProgram.execute(
      'Licence 1',
      new NoDescription(),
      [{ courseId: '1', annualHours: 60 }],
    );
    const programId = created.toView().id;

    const updated = await updateProgram.execute(
      programId,
      '  Licence 2  ',
      new TextDescription('Deuxième année'),
    );
    expect(updated.toView().title).toBe('Licence 2');
    expect(updated.toView().description.orElse('')).toBe('Deuxième année');

    const deleted = await deleteProgram.execute(programId);
    expect(deleted.toView().id).toBe(programId);
    expect(deleted.toView().teachings).toEqual([
      { courseId: '1', annualHours: 60 },
    ]);

    await new ExpectedErrorAssertion(() =>
      getProgram.execute(programId),
    ).throwsCatalogError('PROGRAMME_INTROUVABLE', 404);

    await new ExpectedErrorAssertion(() =>
      deleteProgram.execute(programId),
    ).throwsCatalogError('PROGRAMME_INTROUVABLE', 404);

    const softDeletedPrograms = await dataSource
      .getRepository(ProgramOrmEntity)
      .createQueryBuilder('p')
      .withDeleted()
      .where('p.id = :id AND p.deleted_at IS NOT NULL', { id: programId })
      .getCount();
    const softDeletedTeachings = await dataSource
      .getRepository(TeachingOrmEntity)
      .createQueryBuilder('t')
      .withDeleted()
      .where('t.program_id = :id AND t.deleted_at IS NOT NULL', {
        id: programId,
      })
      .getCount();

    expect(softDeletedPrograms).toBe(1);
    expect(softDeletedTeachings).toBe(1);
  });
});
