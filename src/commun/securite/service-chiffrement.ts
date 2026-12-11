import { Injectable, Logger } from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from 'node:crypto';

const ALGORITHME = 'aes-256-gcm';
const LONGUEUR_CLE = 32;
const LONGUEUR_IV = 12;
const SEPARATEUR = '.';

/**
 * Chiffrement réversible (AES-256-GCM) pour les rares secrets que l'administrateur
 * doit pouvoir relire, comme un code d'appairage encore valable.
 * La clé vient de CLE_CHIFFREMENT (32 octets en base64) ; sans elle, hors production,
 * une clé temporaire est créée : les valeurs chiffrées deviennent illisibles au redémarrage.
 */
@Injectable()
export class ServiceChiffrement {
  private readonly journal = new Logger(ServiceChiffrement.name);
  private readonly cle: Buffer;

  constructor() {
    this.cle = this.chargerCle();
  }

  chiffrer(texte: string): string {
    const iv = randomBytes(LONGUEUR_IV);
    const chiffreur = createCipheriv(ALGORITHME, this.cle, iv);
    const donnees = Buffer.concat([
      chiffreur.update(texte, 'utf8'),
      chiffreur.final(),
    ]);
    return [iv, chiffreur.getAuthTag(), donnees]
      .map((partie) => partie.toString('base64url'))
      .join(SEPARATEUR);
  }

  /** Signature HMAC-SHA256 : la clé est dérivée par usage, elle ne sert jamais telle quelle à signer. */
  signer(usage: string, donnees: string): string {
    const cleDerivee = createHmac('sha256', this.cle).update(usage).digest();
    return createHmac('sha256', cleDerivee).update(donnees).digest('base64url');
  }

  /** Renvoie null si la valeur est illisible (clé changée, donnée altérée). */
  dechiffrer(valeur: string): string | null {
    const [iv, balise, donnees] = valeur
      .split(SEPARATEUR)
      .map((partie) => Buffer.from(partie, 'base64url'));
    if (!iv || !balise || !donnees) return null;
    try {
      const dechiffreur = createDecipheriv(ALGORITHME, this.cle, iv);
      dechiffreur.setAuthTag(balise);
      return Buffer.concat([
        dechiffreur.update(donnees),
        dechiffreur.final(),
      ]).toString('utf8');
    } catch {
      return null;
    }
  }

  private chargerCle(): Buffer {
    const configuree = process.env.CLE_CHIFFREMENT;
    if (configuree) {
      const cle = Buffer.from(configuree, 'base64');
      if (cle.length !== LONGUEUR_CLE)
        throw new Error(
          'CLE_CHIFFREMENT doit contenir 32 octets encodés en base64',
        );
      return cle;
    }
    if (process.env.NODE_ENV === 'production')
      throw new Error('CLE_CHIFFREMENT est obligatoire en production');

    this.journal.warn(
      '[chargerCle] CLE_CHIFFREMENT absente : clé temporaire, les codes affichés seront illisibles après un redémarrage',
    );
    return randomBytes(LONGUEUR_CLE);
  }
}
