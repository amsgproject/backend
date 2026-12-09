import { Field, ID, ObjectType } from '@nestjs/graphql';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('users')
@ObjectType({ description: 'Utilisateur du système Time Tracker' })
export class User {
  @PrimaryGeneratedColumn('uuid')
  @Field(() => ID, { description: "Identifiant unique de l'utilisateur" })
  id: string;

  @Column({ unique: true })
  @Field({ description: "Adresse e-mail de l'utilisateur" })
  email: string;

  @Column({ name: 'first_name' })
  @Field({ description: "Prénom de l'utilisateur" })
  firstName: string;

  @Column({ name: 'last_name' })
  @Field({ description: "Nom de famille de l'utilisateur" })
  lastName: string;

  @CreateDateColumn({ name: 'created_at' })
  @Field({ description: 'Date de création du compte' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  @Field({ description: 'Date de dernière mise à jour du compte' })
  updatedAt: Date;
}
