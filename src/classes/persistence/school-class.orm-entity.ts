import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('classes')
@Index('UQ_classes_name_active', ['name'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
export class SchoolClassOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ type: 'varchar' })
  name!: string;

  @Column({ name: 'has_description', type: 'boolean', default: false })
  hasDescription!: boolean;

  @Column({ name: 'description_text', type: 'text', default: '' })
  descriptionText!: string;

  @Column({ name: 'has_assigned_program', type: 'boolean', default: false })
  hasAssignedProgram!: boolean;

  @Index('IDX_classes_assigned_program_id')
  @Column({ name: 'assigned_program_id', type: 'varchar', default: '' })
  assignedProgramId!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt?: Date;
}
