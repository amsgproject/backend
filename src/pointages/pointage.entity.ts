import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('session_clockings')
@Index('UQ_session_clockings_session', ['sessionId'], { unique: true })
@Index('IDX_session_clockings_teacher', ['teacherId'])
export class ClockingEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'session_id', type: 'uuid' })
  sessionId!: string;

  @Column({ name: 'teacher_id', type: 'uuid' })
  teacherId!: string;

  @Column({ name: 'terminal_id', type: 'uuid' })
  terminalId!: string;

  @Column({ name: 'recorded_at', type: 'timestamptz' })
  recordedAt!: Date;

  @Column({ name: 'scheduled_minutes', type: 'int' })
  scheduledMinutes!: number;

  @Column({ name: 'credited_minutes', type: 'int' })
  creditedMinutes!: number;

  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt!: Date | null;
}

@Entity('clocking_attempts')
@Index('IDX_clocking_attempts_user_recorded', ['userId', 'recordedAt'])
export class ClockingAttemptEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;
  @Column({ name: 'recorded_at', type: 'timestamptz' })
  recordedAt!: Date;
  @Column({ name: 'rejection_code', type: 'varchar' })
  rejectionCode!: string;
}
