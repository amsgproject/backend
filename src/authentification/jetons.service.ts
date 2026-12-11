import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthenticationConfiguration } from './configuration-authentification';

export interface VerifiedAccessToken {
  userId: string;
  issuedAt: number;
}

/** JWT d'accès : HS256 imposé, émetteur et audience vérifiés, aucune donnée personnelle dedans. */
@Injectable()
export class TokensService {
  constructor(
    private readonly jwt: JwtService,
    private readonly configuration: AuthenticationConfiguration,
  ) {}

  signAccess(userId: string): Promise<string> {
    return this.jwt.signAsync(
      {},
      {
        subject: userId,
        secret: this.configuration.accessSecret,
        algorithm: 'HS256',
        expiresIn: this.configuration.accessDurationSeconds,
        issuer: this.configuration.issuer,
        audience: this.configuration.audience,
      },
    );
  }

  /** `null` pour tout jeton invalide : signature, expiration, algorithme, émetteur ou audience. */
  async verifyAccess(token: string): Promise<VerifiedAccessToken | null> {
    try {
      const content = await this.jwt.verifyAsync<{
        sub?: string;
        iat?: number;
      }>(token, {
        secret: this.configuration.accessSecret,
        algorithms: ['HS256'],
        issuer: this.configuration.issuer,
        audience: this.configuration.audience,
      });
      if (!content.sub || typeof content.iat !== 'number') return null;
      return { userId: content.sub, issuedAt: content.iat };
    } catch {
      return null;
    }
  }
}
