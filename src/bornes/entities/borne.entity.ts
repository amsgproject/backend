import { Field, ID, ObjectType, registerEnumType } from '@nestjs/graphql';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum TerminalStatus {
  PENDING = 'PENDING',
  ACTIVE = 'ACTIVE',
  REVOKED = 'REVOKED',
}

registerEnumType(TerminalStatus, {
  name: 'TerminalStatus',
  description:
    "PENDING : code d'appairage émis, ACTIVE : appareil appairé, REVOKED : désactivée",
});

@Entity('terminals')
@ObjectType({
  description: "Appareil de pointage de l'école (ce n'est pas un utilisateur)",
})
export class Terminal {
  @PrimaryGeneratedColumn('uuid')
  @Field(() => ID)
  id: string;

  @Column()
  @Field()
  name: string;

  @Column({ type: 'varchar', nullable: true })
  @Field(() => String, { nullable: true })
  location: string | null;

  @Column({
    type: 'enum',
    enum: TerminalStatus,
    default: TerminalStatus.PENDING,
  })
  @Field(() => TerminalStatus)
  status: TerminalStatus;

  /** Empreinte du code d'appairage ; jamais le code lui-même. */
  @Column({
    name: 'pairing_code_hash',
    type: 'varchar',
    nullable: true,
    select: false,
  })
  pairingCodeHash: string | null;

  /** Code chiffré (réversible) pour que l'admin puisse le revoir tant que la borne n'est pas appairée. */
  @Column({
    name: 'pairing_code_encrypted',
    type: 'varchar',
    nullable: true,
    select: false,
  })
  encryptedPairingCode: string | null;

  /** Empreinte du jeton d'appareil ; jamais le jeton lui-même. */
  @Column({
    name: 'device_token_hash',
    type: 'varchar',
    nullable: true,
    select: false,
  })
  deviceTokenHash: string | null;

  /** Fin de la session de l'appareil : passé ce délai, un nouveau code d'appairage est nécessaire. */
  @Column({ name: 'token_expires_at', type: 'timestamptz', nullable: true })
  tokenExpiresAt: Date | null;

  @Column({ name: 'last_activity_at', type: 'timestamptz', nullable: true })
  @Field(() => Date, { nullable: true })
  lastActivityAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  @Field()
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt?: Date;
}
