import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigurationAuthentification } from './configuration-authentification';

export interface JetonAccesVerifie {
  utilisateurId: string;
  emisLe: number;
}

/** JWT d'accès : HS256 imposé, émetteur et audience vérifiés, aucune donnée personnelle dedans. */
@Injectable()
export class JetonsService {
  constructor(
    private readonly jwt: JwtService,
    private readonly configuration: ConfigurationAuthentification,
  ) {}

  signerAcces(utilisateurId: string): Promise<string> {
    return this.jwt.signAsync(
      {},
      {
        subject: utilisateurId,
        secret: this.configuration.secretAcces,
        algorithm: 'HS256',
        expiresIn: this.configuration.dureeAccesSecondes,
        issuer: this.configuration.emetteur,
        audience: this.configuration.audience,
      },
    );
  }

  /** `null` pour tout jeton invalide : signature, expiration, algorithme, émetteur ou audience. */
  async verifierAcces(jeton: string): Promise<JetonAccesVerifie | null> {
    try {
      const contenu = await this.jwt.verifyAsync<{
        sub?: string;
        iat?: number;
      }>(jeton, {
        secret: this.configuration.secretAcces,
        algorithms: ['HS256'],
        issuer: this.configuration.emetteur,
        audience: this.configuration.audience,
      });
      if (!contenu.sub || typeof contenu.iat !== 'number') return null;
      return { utilisateurId: contenu.sub, emisLe: contenu.iat };
    } catch {
      return null;
    }
  }
}
