import { slotsOverlap, timeToMinutes } from './overlap';

describe('timeToMinutes', () => {
  it('convertit 09:00 en 540', () => expect(timeToMinutes('09:00')).toBe(540));
  it('convertit 12:30 en 750', () => expect(timeToMinutes('12:30')).toBe(750));
  it('convertit 00:00 en 0', () => expect(timeToMinutes('00:00')).toBe(0));
});

describe('slotsOverlap', () => {
  it('détecte un chevauchement partiel', () => {
    expect(slotsOverlap('09:00', 180, '11:00', 180)).toBe(true);
  });
  it('ne marque pas les créneaux contigus comme chevauchants', () => {
    expect(slotsOverlap('09:00', 180, '12:00', 180)).toBe(false);
  });
  it('détecte un créneau inclus dans un autre', () => {
    expect(slotsOverlap('09:00', 180, '10:00', 60)).toBe(true);
  });
  it('accepte des créneaux distincts', () => {
    expect(slotsOverlap('13:00', 180, '09:00', 180)).toBe(false);
  });
});
