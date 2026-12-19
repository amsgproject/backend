import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../utilisateurs/entities/utilisateur.entity';

@Entity('teaching_sessions')
@Index('IDX_teaching_sessions_class_date', ['classId', 'date'])
@Index('IDX_teaching_sessions_class_course', ['classId', 'courseId'])
@Index('IDX_teaching_sessions_teacher_date', ['teacherId', 'date'])
export class SessionOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ name: 'class_id', type: 'varchar' })
  classId!: string;

  @Column({ name: 'course_id', type: 'varchar' })
  courseId!: string;

  @Column({ name: 'teacher_id', type: 'varchar', default: '' })
  teacherId!: string;

  @Column({ name: 'session_date', type: 'varchar', length: 10 })
  date!: string;

  @Column({ name: 'start_time', type: 'varchar', length: 5 })
  startTime!: string;

  @Column({ name: 'duration_minutes', type: 'int' })
  durationMinutes!: number;

  @Column({ name: 'teacher_user_id', type: 'uuid', nullable: true })
  teacherUserId!: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({
    name: 'teacher_user_id',
    foreignKeyConstraintName: 'FK_teaching_sessions_teacher_user',
  })
  teacher?: User;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt?: Date;
}
