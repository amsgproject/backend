import { Field, ID, ObjectType } from '@nestjs/graphql';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../utilisateurs/entities/utilisateur.entity';

@Entity('teachers')
@Index('UQ_teachers_phone_not_deleted', ['phone'], {
  unique: true,
  where: '"deleted_at" IS NULL AND "phone" IS NOT NULL',
})
@ObjectType({ description: "Fiche d'un professeur, liée à son compte" })
export class Teacher {
  @PrimaryGeneratedColumn('uuid')
  @Field(() => ID)
  id: string;

  @OneToOne(() => User, { nullable: false })
  @JoinColumn({ name: 'user_id' })
  @Field(() => User, {
    nullable: true,
    description:
      'Compte du professeur (nom, prénom), quand la relation est chargée',
  })
  user: User;

  @Column({ name: 'user_id', unique: true })
  userId: string;

  @Column({ type: 'varchar', nullable: true })
  @Field(() => String, { nullable: true })
  phone: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt?: Date;
}
