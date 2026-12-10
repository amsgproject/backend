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

@Entity('utilisateurs')
@Index('UQ_utilisateurs_email_non_supprime', ['email'], {
  unique: true,
  where: '"supprime_le" IS NULL',
})
@ObjectType({ description: 'Utilisateur du système' })
export class Utilisateur {
  @PrimaryGeneratedColumn('uuid')
  @Field(() => ID)
  id: string;

  @Column()
  @Field({ description: 'Unique parmi les comptes non supprimés' })
  email: string;

  @Column()
  @Field()
  prenom: string;

  @Column()
  @Field()
  nom: string;

  @Column({ type: 'enum', enum: Role })
  @Field(() => Role)
  role: Role;

  @Column({ default: true })
  @Field({ description: 'false : compte désactivé, réversible' })
  actif: boolean;

  /** Jamais exposé en GraphQL ni chargé par défaut. */
  @Column({
    name: 'mot_de_passe_hache',
    type: 'varchar',
    nullable: true,
    select: false,
  })
  motDePasseHache: string | null;

  @Column({ name: 'doit_changer_mot_de_passe', default: true })
  @Field({
    description: 'true tant que le mot de passe temporaire est en place',
  })
  doitChangerMotDePasse: boolean;

  @Column({ name: 'echecs_connexion', type: 'int', default: 0 })
  echecsConnexion: number;

  @Column({ name: 'verrouille_jusqua', type: 'timestamptz', nullable: true })
  verrouilleJusqua: Date | null;

  /** Tout jeton émis avant cette date est refusé : coupe d'un coup toutes les sessions du compte. */
  @Column({
    name: 'sessions_valides_depuis',
    type: 'timestamptz',
    nullable: true,
  })
  sessionsValidesDepuis: Date | null;

  @CreateDateColumn({ name: 'cree_le' })
  @Field()
  creeLe: Date;

  @UpdateDateColumn({ name: 'modifie_le' })
  @Field()
  modifieLe: Date;

  /** Suppression logique : la ligne reste en base. */
  @DeleteDateColumn({ name: 'supprime_le' })
  supprimeLe?: Date;
}
