import { Field, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { AcademicYear } from '../../annees-scolaires/entities/annee-scolaire.entity';
import { Teacher } from '../../professeurs/entities/professeur.entity';
import { Room } from '../../salles/entities/salle.entity';

export enum DayOfWeek {
  MONDAY = 1,
  TUESDAY = 2,
  WEDNESDAY = 3,
  THURSDAY = 4,
  FRIDAY = 5,
  SATURDAY = 6,
}

registerEnumType(DayOfWeek, {
  name: 'DayOfWeek',
  description: '1=Lundi, 2=Mardi, 3=Mercredi, 4=Jeudi, 5=Vendredi, 6=Samedi',
});

@Entity('affectations')
@ObjectType({ description: "Créneau hebdomadaire de l'emploi du temps" })
export class Affectation {
  @PrimaryGeneratedColumn('uuid')
  @Field(() => ID)
  id!: string;

  @Column({ name: 'academic_year_id' })
  academicYearId!: string;

  @ManyToOne(() => AcademicYear)
  @JoinColumn({ name: 'academic_year_id' })
  @Field(() => AcademicYear)
  academicYear!: AcademicYear;

  @Column({ name: 'teacher_id' })
  teacherId!: string;

  @ManyToOne(() => Teacher)
  @JoinColumn({ name: 'teacher_id' })
  @Field(() => Teacher)
  teacher!: Teacher;

  @Column({ name: 'class_id' })
  classId!: string;

  @Field({ description: 'Identifiant de la classe' })
  get classIdField(): string {
    return this.classId;
  }

  @Column({ name: 'course_id', type: 'varchar', length: 20 })
  @Field({ description: 'Identifiant du cours' })
  courseId!: string;

  @Column({ name: 'room_id' })
  roomId!: string;

  @ManyToOne(() => Room)
  @JoinColumn({ name: 'room_id' })
  @Field(() => Room)
  room!: Room;

  @Column({ name: 'day_of_week', type: 'smallint' })
  @Field(() => Int, { description: '1=Lundi … 6=Samedi' })
  dayOfWeek!: number;

  @Column({ name: 'start_time', type: 'varchar', length: 5 })
  @Field({ description: 'Heure de début HH:mm' })
  startTime!: string;

  @Column({ name: 'duration_minutes', type: 'int', default: 180 })
  @Field(() => Int, { description: 'Durée en minutes' })
  durationMinutes!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt?: Date;
}
