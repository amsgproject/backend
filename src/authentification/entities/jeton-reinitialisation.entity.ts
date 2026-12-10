import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

/** Lien de réinitialisation du mot de passe : usage unique, valeur brute jamais stockée. */
@Entity('jetons_reinitialisation')
@Index('UQ_jetons_reinitialisation_empreinte', ['empreinteJeton'], {
  unique: true,
})
@Index('IDX_jetons_reinitialisation_utilisateur', ['utilisateurId'])
export class JetonReinitialisation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'utilisateur_id', type: 'uuid' })
  utilisateurId: string;

  @Column({ name: 'empreinte_jeton' })
  empreinteJeton: string;

  @Column({ name: 'expire_le', type: 'timestamptz' })
  expireLe: Date;

  @Column({ name: 'utilise_le', type: 'timestamptz', nullable: true })
  utiliseLe: Date | null;

  @CreateDateColumn({ name: 'cree_le', type: 'timestamptz' })
  creeLe: Date;
}
