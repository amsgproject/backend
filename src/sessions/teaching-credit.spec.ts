import { TeachingCreditLedger } from './teaching-credit';

describe('Teaching credited minutes', () => {
  it('leaves the full teaching quota when no attendance has been credited', () => {
    expect(new TeachingCreditLedger('A', 'math', 240, []).toSummary()).toEqual({ classId: 'A', courseId: 'math', plannedMinutes: 240, creditedMinutes: 0, remainingMinutes: 240 });
  });
  it('sums actual credited minutes, with cancelled attendance contributing zero', () => {
    expect(new TeachingCreditLedger('A', 'math', 300, [{teacherId:'alice',creditedMinutes:120}, {teacherId:'bob',creditedMinutes:60}, {teacherId:'alice',creditedMinutes:0}]).toSummary()).toEqual({classId:'A',courseId:'math',plannedMinutes:300,creditedMinutes:180,remainingMinutes:120});
  });
  it('reports each teacher contribution without assigning an individual quota', () => {
    const ledger = new TeachingCreditLedger('A','math',300,[{teacherId:'alice',creditedMinutes:120},{teacherId:'bob',creditedMinutes:60},{teacherId:'alice',creditedMinutes:0}]);
    expect(ledger.forTeacher('alice')).toEqual({...ledger.toSummary(),teacherId:'alice',teacherCreditedMinutes:120});
    expect(ledger.forTeacher('bob').teacherCreditedMinutes).toBe(60);
    expect(ledger.forTeacher('other').teacherCreditedMinutes).toBe(0);
  });
});
