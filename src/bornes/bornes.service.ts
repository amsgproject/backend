import { Injectable, Logger } from '@nestjs/common';
import { GestionnaireTransaction } from '../commun/base-de-donnees/gestionnaire-transaction';
import {
  CodeErreur,
  conflit,
  introuvable,
  requeteInvalide,
} from '../commun/erreurs/erreurs';
import { ServiceChiffrement } from '../commun/securite/service-chiffrement';
import { ServiceHachage } from '../commun/securite/service-hachage';
import { Horloge } from '../commun/temps/horloge';
import {
  AppairerBorneInput,
  BorneAvecCodeAppairage,
  CreerBorneInput,
  ResultatAppairage,
} from './dto/bornes.dto';
import { Borne, StatutBorne } from './entities/borne.entity';
import { BornesRepository } from './bornes.repository';

export const DELAI_HORS_LIGNE_MS = 2 * 60 * 1000;

@Injectable()
export class BornesService {
  private readonly journal = new Logger(BornesService.name);

  constructor(
    private readonly bornes: BornesRepository,
    private readonly hachage: ServiceHachage,
    private readonly chiffrement: ServiceChiffrement,
    private readonly horloge: Horloge,
    private readonly transaction: GestionnaireTransaction,
  ) {}

  async creer(entree: CreerBorneInput): Promise<BorneAvecCodeAppairage> {
    const codeAppairage = this.hachage.genererCodeAppairage();
    const borne = await this.bornes.creer({
      nom: entree.nom,
      emplacement: entree.emplacement ?? null,
      statut: StatutBorne.EN_ATTENTE,
      ...this.champsCodeAppairage(codeAppairage),
    });

    this.journal.log(`[creer] borne ${borne.id} creee`);
    return { borne, codeAppairage };
  }

  lister(): Promise<Borne[]> {
    return this.bornes.lister();
  }

  async trouver(id: string): Promise<Borne> {
    const borne = await this.bornes.trouverParId(id);
    if (!borne) throw this.borneIntrouvable();
    return borne;
  }

  /** Nouveau code : l'appareil actuel, s'il existe, perd son accès. */
  async regenererCodeAppairage(id: string): Promise<BorneAvecCodeAppairage> {
    const borne = await this.trouver(id);
    if (borne.statut === StatutBorne.REVOQUEE) throw this.borneRevoquee();

    const codeAppairage = this.hachage.genererCodeAppairage();
    Object.assign(borne, {
      statut: StatutBorne.EN_ATTENTE,
      jetonAppareilHache: null,
      ...this.champsCodeAppairage(codeAppairage),
    });
    await this.bornes.sauvegarder(borne);

    this.journal.log(
      `[regenererCodeAppairage] nouveau code pour la borne ${id}`,
    );
    return { borne, codeAppairage };
  }

  async revoquer(id: string): Promise<Borne> {
    const borne = await this.trouver(id);
    this.retirerAcces(borne);
    await this.bornes.sauvegarder(borne);

    this.journal.log(`[revoquer] borne ${id} revoquee`);
    return borne;
  }

  async supprimer(id: string): Promise<Borne> {
    const borne = await this.trouver(id);
    this.retirerAcces(borne);
    await this.bornes.sauvegarder(borne);
    await this.bornes.supprimerLogiquement(borne);

    this.journal.log(`[supprimer] borne ${id} supprimee logiquement`);
    return borne;
  }

  /** Échange le code d'appairage contre un jeton d'appareil. Le code est à usage unique. */
  async appairer(entree: AppairerBorneInput): Promise<ResultatAppairage> {
    const empreinteCode = this.hachage.empreinte(entree.code);
    const jetonAppareil = this.hachage.genererJeton();

    const borne = await this.transaction.executer(async (manager) => {
      const candidate = await this.bornes.trouverEnAttenteParCodeVerrouille(
        empreinteCode,
        manager,
      );
      if (!candidate) throw this.codeInvalide();

      Object.assign(candidate, {
        statut: StatutBorne.ACTIVE,
        codeAppairageHache: null,
        codeAppairageChiffre: null,
        jetonAppareilHache: this.hachage.empreinte(jetonAppareil),
        derniereActiviteLe: this.horloge.maintenant(),
      });
      return this.bornes.sauvegarder(candidate, manager);
    });

    this.journal.log(`[appairer] borne ${borne.id} appairee`);
    return { borne, jetonAppareil };
  }

  /** Code en attente d'être saisi sur l'appareil, pour l'admin ; null une fois utilisé ou si la borne est révoquée. */
  async consulterCodeAppairage(borne: Borne): Promise<string | null> {
    if (borne.statut !== StatutBorne.EN_ATTENTE) return null;
    const chiffre = await this.bornes.trouverCodeChiffre(borne.id);
    return chiffre ? this.chiffrement.dechiffrer(chiffre) : null;
  }

  estEnLigne(borne: Borne): boolean {
    if (borne.statut !== StatutBorne.ACTIVE || !borne.derniereActiviteLe)
      return false;
    return (
      this.horloge.maintenant().getTime() -
        borne.derniereActiviteLe.getTime() <=
      DELAI_HORS_LIGNE_MS
    );
  }

  private champsCodeAppairage(code: string) {
    return {
      codeAppairageHache: this.hachage.empreinte(code),
      codeAppairageChiffre: this.chiffrement.chiffrer(code),
    };
  }

  private retirerAcces(borne: Borne): void {
    Object.assign(borne, {
      statut: StatutBorne.REVOQUEE,
      codeAppairageHache: null,
      codeAppairageChiffre: null,
      jetonAppareilHache: null,
    });
  }

  private borneIntrouvable() {
    return introuvable(CodeErreur.BorneIntrouvable, 'Borne introuvable');
  }

  private borneRevoquee() {
    return conflit(
      CodeErreur.BorneRevoquee,
      'Cette borne est révoquée : créez-en une nouvelle',
    );
  }

  /** Même message pour un code faux ou déjà utilisé : on ne renseigne pas un attaquant. */
  private codeInvalide() {
    return requeteInvalide(
      CodeErreur.CodeAppairageInvalide,
      "Code d'appairage invalide ou déjà utilisé",
    );
  }
}
