/** Convertit "HH:mm" en minutes depuis minuit. */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Retourne true si les deux créneaux se chevauchent (exclusif aux bornes).
 * [start1, start1+dur1[ ∩ [start2, start2+dur2[ ≠ ∅
 */
export function slotsOverlap(
  start1: string,
  duration1: number,
  start2: string,
  duration2: number,
): boolean {
  const s1 = timeToMinutes(start1);
  const e1 = s1 + duration1;
  const s2 = timeToMinutes(start2);
  const e2 = s2 + duration2;
  return s1 < e2 && s2 < e1;
}

export interface SlotCandidate {
  teacherId: string;
  classId: string;
  roomId: string;
  dayOfWeek: number;
  startTime: string;
  durationMinutes: number;
  academicYearId: string;
}

export interface ExistingSlot extends SlotCandidate {
  id: string;
}

export type ConflictType = 'TEACHER' | 'CLASS' | 'ROOM';

/**
 * Cherche le premier conflit de type (prof, classe, salle) entre le candidat
 * et une liste d'affectations existantes (même année, même jour).
 */
export function findConflict(
  candidate: SlotCandidate,
  existing: ExistingSlot[],
  excludeId?: string,
): ConflictType | null {
  for (const slot of existing) {
    if (slot.id === excludeId) continue;
    if (
      !slotsOverlap(
        candidate.startTime,
        candidate.durationMinutes,
        slot.startTime,
        slot.durationMinutes,
      )
    ) {
      continue;
    }
    if (slot.teacherId === candidate.teacherId) return 'TEACHER';
    if (slot.classId === candidate.classId) return 'CLASS';
    if (slot.roomId === candidate.roomId) return 'ROOM';
  }
  return null;
}
