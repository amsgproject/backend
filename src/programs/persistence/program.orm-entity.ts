import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('programs')
export class ProgramOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ type: 'varchar' })
  title!: string;

  @Column({ name: 'has_description', type: 'boolean', default: false })
  hasDescription!: boolean;

  @Column({ name: 'description_text', type: 'text', default: '' })
  descriptionText!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt?: Date;
}

@Entity('program_teachings')
@Index(
  'UQ_program_teachings_program_course_active',
  ['programId', 'courseId'],
  {
    unique: true,
    where: '"deleted_at" IS NULL',
  },
)
export class TeachingOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'program_id', type: 'uuid' })
  programId!: string;

  @ManyToOne(() => ProgramOrmEntity)
  @JoinColumn({ name: 'program_id' })
  program?: ProgramOrmEntity;

  @Column({ name: 'course_id', type: 'varchar' })
  courseId!: string;

  @Column({ name: 'annual_hours', type: 'int' })
  annualHours!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt?: Date;
}
