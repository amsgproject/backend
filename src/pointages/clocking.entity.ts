import { Field, ID, ObjectType } from '@nestjs/graphql';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Affectation } from '../affectations/entities/affectation.entity';
import { Teacher } from '../professeurs/entities/professeur.entity';

@Entity('clockings')
@Unique('UQ_clockings_affectation_date', ['affectationId', 'clockingDate'])
@Index('IDX_clockings_teacher_date', ['teacherId', 'clockingDate'])
@ObjectType({ description: 'Pointage basé sur une affectation hebdomadaire' })
export class Clocking {
  @PrimaryGeneratedColumn('uuid')
  @Field(() => ID)
  id!: string;

  @Column({ name: 'affectation_id' })
  affectationId!: string;

  @ManyToOne(() => Affectation)
  @JoinColumn({ name: 'affectation_id' })
  @Field(() => Affectation)
  affectation!: Affectation;

  @Column({ name: 'teacher_id' })
  teacherId!: string;

  @ManyToOne(() => Teacher)
  @JoinColumn({ name: 'teacher_id' })
  teacher!: Teacher;

  @Column({ name: 'terminal_id' })
  terminalId!: string;

  @Column({ name: 'clocking_date', type: 'date' })
  @Field({ description: 'Date du pointage YYYY-MM-DD' })
  clockingDate!: string;

  @CreateDateColumn({ name: 'recorded_at' })
  @Field({ description: "Horodatage serveur de l'enregistrement" })
  recordedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt?: Date;
}
