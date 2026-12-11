import { Field, ID, ObjectType, registerEnumType } from '@nestjs/graphql';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum StatutBorne {
  EN_ATTENTE = 'EN_ATTENTE',
  ACTIVE = 'ACTIVE',
  REVOQUEE = 'REVOQUEE',
}

registerEnumType(StatutBorne, {
  name: 'StatutBorne',
  description:
    "EN_ATTENTE : code d'appairage émis, ACTIVE : appareil appairé, REVOQUEE : désactivée",
});

@Entity('bornes')
@ObjectType({
  description: "Appareil de pointage de l'école (ce n'est pas un utilisateur)",
})
export class Borne {
  @PrimaryGeneratedColumn('uuid')
  @Field(() => ID)
  id: string;

  @Column()
  @Field()
  nom: string;

  @Column({ type: 'varchar', nullable: true })
  @Field(() => String, { nullable: true })
  emplacement: string | null;

  @Column({ type: 'enum', enum: StatutBorne, default: StatutBorne.EN_ATTENTE })
  @Field(() => StatutBorne)
  statut: StatutBorne;

  /** Empreinte du code d'appairage ; jamais le code lui-même. */
  @Column({
    name: 'code_appairage_hache',
    type: 'varchar',
    nullable: true,
    select: false,
  })
  codeAppairageHache: string | null;

  /** Code chiffré (réversible) pour que l'admin puisse le revoir tant que la borne n'est pas appairée. */
  @Column({
    name: 'code_appairage_chiffre',
    type: 'varchar',
    nullable: true,
    select: false,
  })
  codeAppairageChiffre: string | null;

  /** Empreinte du jeton d'appareil ; jamais le jeton lui-même. */
  @Column({
    name: 'jeton_appareil_hache',
    type: 'varchar',
    nullable: true,
    select: false,
  })
  jetonAppareilHache: string | null;

  /** Fin de la session de l'appareil : passé ce délai, un nouveau code d'appairage est nécessaire. */
  @Column({ name: 'jeton_expire_le', type: 'timestamptz', nullable: true })
  jetonExpireLe: Date | null;

  @Column({ name: 'derniere_activite_le', type: 'timestamptz', nullable: true })
  @Field(() => Date, { nullable: true })
  derniereActiviteLe: Date | null;

  @CreateDateColumn({ name: 'cree_le' })
  @Field()
  creeLe: Date;

  @UpdateDateColumn({ name: 'modifie_le' })
  modifieLe: Date;

  @DeleteDateColumn({ name: 'supprime_le' })
  supprimeLe?: Date;
}
