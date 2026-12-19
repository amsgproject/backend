import { Field, ID, ObjectType } from '@nestjs/graphql';
import {
  Column, CreateDateColumn, DeleteDateColumn, Entity,
  PrimaryGeneratedColumn, UpdateDateColumn,
} from 'typeorm';

@Entity('academic_years')
@ObjectType({ description: 'Année scolaire (octobre → septembre)' })
export class AcademicYear {
  @PrimaryGeneratedColumn('uuid')
  @Field(() => ID)
  id!: string;

  @Column({ type: 'varchar', length: 20 })
  @Field({ description: 'Ex : "2025-2026"' })
  label!: string;

  @Column({ name: 'start_date', type: 'date' })
  @Field({ description: 'Date de début YYYY-MM-DD' })
  startDate!: string;

  @Column({ name: 'end_date', type: 'date' })
  @Field({ description: 'Date de fin YYYY-MM-DD' })
  endDate!: string;

  @Column({ name: 'is_active', type: 'boolean', default: false })
  @Field({ description: "Année en cours ; une seule peut être active à la fois" })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt?: Date;
}
