import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

/**
 * Un jeton de rafraîchissement émis. La valeur brute n'est jamais stockée, seulement son empreinte.
 * Les lignes ne sont jamais supprimées : un jeton est marqué utilisé ou révoqué.
 */
@Entity('sessions')
@Index('UQ_sessions_empreinte', ['empreinteJeton'], { unique: true })
@Index('IDX_sessions_famille', ['famille'])
export class Session {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'utilisateur_id', type: 'uuid' })
  utilisateurId: string;

  /** Tous les jetons issus d'une même connexion partagent la famille ; la réutilisation d'un jeton la révoque. */
  @Column({ type: 'uuid' })
  famille: string;

  @Column({ name: 'empreinte_jeton' })
  empreinteJeton: string;

  @Column({ name: 'expire_le', type: 'timestamptz' })
  expireLe: Date;

  @Column({ name: 'utilise_le', type: 'timestamptz', nullable: true })
  utiliseLe: Date | null;

  @Column({ name: 'revoque_le', type: 'timestamptz', nullable: true })
  revoqueLe: Date | null;

  @Column({ name: 'agent_utilisateur', type: 'varchar', nullable: true })
  agentUtilisateur: string | null;

  @Column({ type: 'varchar', nullable: true })
  ip: string | null;

  @CreateDateColumn({ name: 'cree_le', type: 'timestamptz' })
  creeLe: Date;
}
