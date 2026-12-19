import { AffectationsService } from './affectations.service';
import { AffectationsRepository } from './affectations.repository';

const makeRepo = (): jest.Mocked<AffectationsRepository> =>
  ({
    findAll: jest.fn(),
    findById: jest.fn(),
    findByYearAndDay: jest.fn(),
    findByTeacher: jest.fn(),
    findByClass: jest.fn(),
    save: jest.fn(),
    create: jest.fn(),
    softDelete: jest.fn(),
  }) as any;

const makeSettings = () => ({
  get: jest.fn().mockResolvedValue(180),
});

describe('AffectationsService', () => {
  let service: AffectationsService;
  let repo: jest.Mocked<AffectationsRepository>;
  let settings: ReturnType<typeof makeSettings>;

  beforeEach(() => {
    repo = makeRepo();
    settings = makeSettings();
    service = new AffectationsService(repo, settings as any);
  });

  describe('create', () => {
    const input = {
      academicYearId: 'year-1',
      teacherId: 'teacher-1',
      classId: 'class-1',
      courseId: '5',
      roomId: 'room-1',
      dayOfWeek: 1,
      startTime: '09:00',
    };

    it("enregistre l'affectation quand il n'y a aucun conflit", async () => {
      repo.findByYearAndDay.mockResolvedValue([]);
      repo.create.mockReturnValue({
        ...input,
        id: 'new',
        durationMinutes: 180,
      } as any);
      repo.save.mockImplementation(async (a) => a);
      repo.findById.mockImplementation(
        async (id) =>
          ({
            ...input,
            id,
            durationMinutes: 180,
            teacher: { id: input.teacherId },
          }) as any,
      );

      const result = await service.create(input);
      expect(repo.save).toHaveBeenCalled();
      // Rechargée avec ses relations pour la réponse GraphQL.
      expect(repo.findById).toHaveBeenCalledWith('new');
      expect(result.startTime).toBe('09:00');
    });

    it('lève AFFECTATION_TEACHER_CONFLICT si le prof a déjà cours à ce créneau', async () => {
      repo.findByYearAndDay.mockResolvedValue([
        {
          id: 'x',
          teacherId: 'teacher-1',
          classId: 'other',
          roomId: 'other',
          dayOfWeek: 1,
          startTime: '09:00',
          durationMinutes: 180,
          academicYearId: 'year-1',
        } as any,
      ]);
      await expect(service.create(input)).rejects.toMatchObject({
        message: expect.stringContaining('professeur'),
      });
    });

    it('lève AFFECTATION_CLASS_CONFLICT si la classe est déjà prise', async () => {
      repo.findByYearAndDay.mockResolvedValue([
        {
          id: 'x',
          teacherId: 'other',
          classId: 'class-1',
          roomId: 'other',
          dayOfWeek: 1,
          startTime: '09:00',
          durationMinutes: 180,
          academicYearId: 'year-1',
        } as any,
      ]);
      await expect(service.create(input)).rejects.toMatchObject({
        message: expect.stringContaining('classe'),
      });
    });

    it('lève AFFECTATION_ROOM_CONFLICT si la salle est déjà occupée', async () => {
      repo.findByYearAndDay.mockResolvedValue([
        {
          id: 'x',
          teacherId: 'other',
          classId: 'other',
          roomId: 'room-1',
          dayOfWeek: 1,
          startTime: '09:00',
          durationMinutes: 180,
          academicYearId: 'year-1',
        } as any,
      ]);
      await expect(service.create(input)).rejects.toMatchObject({
        message: expect.stringContaining('salle'),
      });
    });
  });
});
