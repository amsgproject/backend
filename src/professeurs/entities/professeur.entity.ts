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
import { Utilisateur } from '../../utilisateurs/entities/utilisateur.entity';

@Entity('professeurs')
@Index('UQ_professeurs_telephone_non_supprime', ['telephone'], {
  unique: true,
  where: '"supprime_le" IS NULL AND "telephone" IS NOT NULL',
})
@ObjectType({ description: "Fiche d'un professeur, liée à son compte" })
export class Professeur {
  @PrimaryGeneratedColumn('uuid')
  @Field(() => ID)
  id: string;

  @OneToOne(() => Utilisateur, { nullable: false })
  @JoinColumn({ name: 'utilisateur_id' })
  utilisateur: Utilisateur;

  @Column({ name: 'utilisateur_id', unique: true })
  utilisateurId: string;

  @Column({ type: 'varchar', nullable: true })
  @Field(() => String, { nullable: true })
  telephone: string | null;

  @CreateDateColumn({ name: 'cree_le' })
  creeLe: Date;

  @UpdateDateColumn({ name: 'modifie_le' })
  modifieLe: Date;

  @DeleteDateColumn({ name: 'supprime_le' })
  supprimeLe?: Date;
}
