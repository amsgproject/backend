import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('courses')
export class Course {

  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
    title!: string;

  @Column({ type: 'text' })
    description!: string;
}