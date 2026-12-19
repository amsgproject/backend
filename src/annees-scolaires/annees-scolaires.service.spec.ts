import { AcademicYearsService } from './annees-scolaires.service';

const makeRepo = () => ({
  findAll: jest.fn(),
  findById: jest.fn(),
  findActive: jest.fn(),
  findByLabel: jest.fn(),
  save: jest.fn(),
  create: jest.fn(),
  softDelete: jest.fn(),
});

const makeClock = (date: Date) => ({ now: () => date });

describe('AcademicYearsService.computeCurrentYear', () => {
  let service: AcademicYearsService;

  beforeEach(() => {
    service = new AcademicYearsService(makeRepo() as any, makeClock(new Date()) as any);
  });

  it('novembre 2025 → 2025-2026', () => {
    const r = service.computeCurrentYear(new Date('2025-11-15'));
    expect(r).toEqual({ label: '2025-2026', startDate: '2025-10-01', endDate: '2026-09-30' });
  });

  it('mars 2026 → 2025-2026', () => {
    const r = service.computeCurrentYear(new Date('2026-03-01'));
    expect(r).toEqual({ label: '2025-2026', startDate: '2025-10-01', endDate: '2026-09-30' });
  });

  it('octobre 2026 → 2026-2027', () => {
    const r = service.computeCurrentYear(new Date('2026-10-01'));
    expect(r).toEqual({ label: '2026-2027', startDate: '2026-10-01', endDate: '2027-09-30' });
  });
});

describe('AcademicYearsService.getActive', () => {
  it('renvoie l\'année active', async () => {
    const repo = makeRepo();
    repo.findActive.mockResolvedValue({ id: 'x', isActive: true });
    const service = new AcademicYearsService(repo as any, makeClock(new Date()) as any);
    await expect(service.getActive()).resolves.toMatchObject({ id: 'x' });
  });

  it('lève une erreur si aucune année active', async () => {
    const repo = makeRepo();
    repo.findActive.mockResolvedValue(null);
    const service = new AcademicYearsService(repo as any, makeClock(new Date()) as any);
    await expect(service.getActive()).rejects.toThrow();
  });
});
