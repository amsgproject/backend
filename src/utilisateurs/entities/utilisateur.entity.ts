import { Field, ID, ObjectType } from '@nestjs/graphql';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Role } from '../../commun/auth/role.enum';

@Entity('users')
@Index('UQ_users_email_not_deleted', ['email'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
@ObjectType({ description: 'Utilisateur du système' })
export class User {
  @PrimaryGeneratedColumn('uuid')
  @Field(() => ID)
  id: string;

  @Column()
  @Field({ description: 'Unique parmi les comptes non supprimés' })
  email: string;

  @Column({ name: 'first_name' })
  @Field()
  firstName: string;

  @Column({ name: 'last_name' })
  @Field()
  lastName: string;

  @Column({ type: 'enum', enum: Role })
  @Field(() => Role)
  role: Role;

  @Column({ default: true })
  @Field({ description: 'false : compte désactivé, réversible' })
  active: boolean;

  /** Jamais exposé en GraphQL ni chargé par défaut. */
  @Column({
    name: 'password_hash',
    type: 'varchar',
    nullable: true,
    select: false,
  })
  passwordHash: string | null;

  @Column({ name: 'must_change_password', default: true })
  @Field({
    description: 'true tant que le mot de passe temporaire est en place',
  })
  mustChangePassword: boolean;

  @Column({ name: 'failed_login_attempts', type: 'int', default: 0 })
  failedLoginAttempts: number;

  @Column({ name: 'locked_until', type: 'timestamptz', nullable: true })
  lockedUntil: Date | null;

  /** Tout jeton émis avant cette date est refusé : coupe d'un coup toutes les sessions du compte. */
  @Column({
    name: 'sessions_valid_since',
    type: 'timestamptz',
    nullable: true,
  })
  sessionsValidSince: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  @Field()
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  @Field()
  updatedAt: Date;

  /** Suppression logique : la ligne reste en base. */
  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt?: Date;
}
