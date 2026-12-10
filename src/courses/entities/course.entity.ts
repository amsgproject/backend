import { Field, ID, ObjectType } from '@nestjs/graphql';
import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('courses')
@ObjectType({ description: 'Cours (matière) enseigné à l\'école' })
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
}
