import { ClockingWindow } from './clocking-window';

describe('Clocking window', () => {
  const session = {
    id: 'first',
    date: '2026-12-13',
    startTime: '08:00',
    durationMinutes: 120,
  };
  it('includes both configured boundaries and credits the scheduled duration', () => {
    const window = new ClockingWindow(30, 30);
    expect(
      window.choose([session], [], Date.parse('2026-12-13T07:30:00Z')),
    ).toEqual(session);
    expect(
      window.choose([session], [], Date.parse('2026-12-13T08:30:00Z')),
    ).toEqual(session);
  });
  it('rejects one millisecond outside either boundary', () => {
    const window = new ClockingWindow(30, 30);
    expect(() =>
      window.choose([session], [], Date.parse('2026-12-13T07:29:59.999Z')),
    ).toThrow();
    expect(() =>
      window.choose([session], [], Date.parse('2026-12-13T08:30:00.001Z')),
    ).toThrow();
  });
  it('distinguishes absence of session, late arrival and duplicate', () => {
    const window = new ClockingWindow(30, 30);
    expect(() =>
      window.choose([], [], Date.parse('2026-12-13T08:00:00Z')),
    ).toThrow('Aucune séance');
    expect(() =>
      window.choose([session], [], Date.parse('2026-12-13T09:00:00Z')),
    ).toThrow();
    expect(() =>
      window.choose([session], ['first'], Date.parse('2026-12-13T08:00:00Z')),
    ).toThrow();
  });
  it('selects nearest unrecorded session, then earlier start and id to resolve ties', () => {
    const window = new ClockingWindow(120, 120);
    const next = { ...session, id: 'second', startTime: '10:00' };
    expect(
      window.choose([session, next], [], Date.parse('2026-12-13T09:10:00Z')),
    ).toEqual(next);
    expect(
      window.choose(
        [session, next],
        ['second'],
        Date.parse('2026-12-13T09:10:00Z'),
      ),
    ).toEqual(session);
    expect(
      window.choose([next, session], [], Date.parse('2026-12-13T09:00:00Z')),
    ).toEqual(session);
    expect(
      window.choose(
        [{ ...session, id: 'z' }, session],
        [],
        Date.parse('2026-12-13T08:00:00Z'),
      ),
    ).toEqual(session);
  });
  it('uses UTC through midnight and configurable zero-width windows', () => {
    const midnight = { ...session, startTime: '00:00' };
    expect(
      new ClockingWindow(30, 0).choose(
        [midnight],
        [],
        Date.parse('2026-12-12T23:30:00Z'),
      ),
    ).toEqual(midnight);
    expect(
      new ClockingWindow(0, 0).choose(
        [midnight],
        [],
        Date.parse('2026-12-13T00:00:00Z'),
      ),
    ).toEqual(midnight);
    expect(() =>
      new ClockingWindow(0, 0).choose(
        [midnight],
        [],
        Date.parse('2026-12-13T00:00:00.001Z'),
      ),
    ).toThrow();
  });
});
