import { Injectable } from '@nestjs/common';
import {
  createHash,
  randomBytes,
  randomInt,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';

interface ParametresScrypt {
  N: number;
  r: number;
  p: number;
}

/** Paramètres actuels : coût mémoire 128 * N * r = 64 Mio. Les anciens hachés restent vérifiables. */
const PARAMETRES_ACTUELS: ParametresScrypt = { N: 65536, r: 8, p: 1 };
/** Format historique `scrypt$sel$cle`, calculé avec les valeurs par défaut de Node. */
const PARAMETRES_HISTORIQUES: ParametresScrypt = { N: 16384, r: 8, p: 1 };

const deriverCle = (
  secret: string,
  sel: Buffer,
  longueur: number,
  parametres: ParametresScrypt,
): Promise<Buffer> =>
  new Promise((resolve, reject) =>
    scrypt(
      secret,
      sel,
      longueur,
      { ...parametres, maxmem: 256 * 1024 * 1024 },
      (erreur, cle) => (erreur ? reject(erreur) : resolve(cle)),
    ),
  );

interface HacheDecode {
  parametres: ParametresScrypt;
  sel: string;
  cle: string;
}

/** Lit `scrypt$N$r$p$sel$cle` (actuel) ou `scrypt$sel$cle` (historique). */
const decoder = (hache: string): HacheDecode | null => {
  const [algorithme, ...champs] = hache.split('$');
  if (algorithme !== ALGORITHME) return null;
  if (champs.length === 2) {
    return {
      parametres: PARAMETRES_HISTORIQUES,
      sel: champs[0],
      cle: champs[1],
    };
  }
  if (champs.length !== 5) return null;
  const [N, r, p, sel, cle] = champs;
  const parametres = { N: Number(N), r: Number(r), p: Number(p) };
  if (Object.values(parametres).some((v) => !Number.isInteger(v) || v < 1))
    return null;
  return { parametres, sel, cle };
};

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
    const cle = await deriverCle(
      motDePasse,
      sel,
      LONGUEUR_CLE,
      PARAMETRES_ACTUELS,
    );
    const { N, r, p } = PARAMETRES_ACTUELS;
    return [
      ALGORITHME,
      N,
      r,
      p,
      sel.toString('base64'),
      cle.toString('base64'),
    ].join('$');
  }

  /** Vrai si le haché a été calculé avec d'anciens paramètres : à recalculer après une connexion réussie. */
  doitEtreRehache(motDePasseHache: string): boolean {
    const decode = decoder(motDePasseHache);
    return (
      !decode ||
      Object.entries(PARAMETRES_ACTUELS).some(
        ([cle, valeur]) =>
          decode.parametres[cle as keyof ParametresScrypt] !== valeur,
      )
    );
  }

  async verifier(
    motDePasse: string,
    motDePasseHache: string,
  ): Promise<boolean> {
    const decode = decoder(motDePasseHache);
    if (!decode?.sel || !decode.cle) return false;

    const attendue = Buffer.from(decode.cle, 'base64');
    const calculee = await deriverCle(
      motDePasse,
      Buffer.from(decode.sel, 'base64'),
      attendue.length,
      decode.parametres,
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
