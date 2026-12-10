import { Injectable } from '@nestjs/common';
import {
  createHash,
  randomBytes,
  randomInt,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';

const deriverCle = (
  secret: string,
  sel: Buffer,
  longueur: number,
): Promise<Buffer> =>
  new Promise((resolve, reject) =>
    scrypt(secret, sel, longueur, (erreur, cle) =>
      erreur ? reject(erreur) : resolve(cle),
    ),
  );

const LONGUEUR_SEL = 16;
const LONGUEUR_CLE = 64;
const ALGORITHME = 'scrypt';
// Sans caractères ambigus (0/O, 1/l/I) pour pouvoir être recopié ou dicté.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

/**
 * Hachage sans dépendance externe (module `crypto` de Node).
 * - mots de passe : scrypt salé, lent volontairement ;
 * - codes et jetons aléatoires : empreinte SHA-256 (le secret est déjà imprévisible).
 */
@Injectable()
export class ServiceHachage {
  async hacher(motDePasse: string): Promise<string> {
    const sel = randomBytes(LONGUEUR_SEL);
    const cle = await deriverCle(motDePasse, sel, LONGUEUR_CLE);
    return [ALGORITHME, sel.toString('base64'), cle.toString('base64')].join(
      '$',
    );
  }

  async verifier(
    motDePasse: string,
    motDePasseHache: string,
  ): Promise<boolean> {
    const [algorithme, sel, cle] = motDePasseHache.split('$');
    if (algorithme !== ALGORITHME || !sel || !cle) return false;

    const attendue = Buffer.from(cle, 'base64');
    const calculee = await deriverCle(
      motDePasse,
      Buffer.from(sel, 'base64'),
      attendue.length,
    );
    return timingSafeEqual(attendue, calculee);
  }

  empreinte(secret: string): string {
    return createHash('sha256').update(secret).digest('hex');
  }

  genererMotDePasseTemporaire(longueur = 14): string {
    return this.genererTexteAleatoire(longueur);
  }

  genererCodeAppairage(longueur = 8): string {
    return this.genererTexteAleatoire(longueur);
  }

  genererJeton(): string {
    return randomBytes(32).toString('base64url');
  }

  private genererTexteAleatoire(longueur: number): string {
    return Array.from(
      { length: longueur },
      () => ALPHABET[randomInt(ALPHABET.length)],
    ).join('');
  }
}
