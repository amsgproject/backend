import { Field, ID, Int, ObjectType } from '@nestjs/graphql';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('courses')
@ObjectType({ description: "Cours (matière) enseigné à l'école" })
export class Course {
  @PrimaryGeneratedColumn()
  @Field(() => ID)
  id!: number;

  @Column()
  @Field({ description: 'Titre du cours' })
  title!: string;

  @Column({ type: 'text' })
  @Field({ description: 'Description du cours' })
  description!: string;

  @Column({ name: 'hourly_rate', type: 'int', default: 0 })
  @Field(() => Int, { description: 'Taux horaire en FCFA' })
  hourlyRate!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt?: Date;
}
