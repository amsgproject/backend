import { Injectable, Logger } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { GestionnaireTransaction } from '../commun/base-de-donnees/gestionnaire-transaction';
import { erreur } from '../commun/erreurs/catalogue-erreurs';
import { ServiceChiffrement } from '../commun/securite/service-chiffrement';
import { ServiceHachage } from '../commun/securite/service-hachage';
import { Horloge } from '../commun/temps/horloge';
import {
  AppairerBorneInput,
  BorneAvecCodeAppairage,
  CreerBorneInput,
  FiltreBornesInput,
  PageBornes,
  QrBorne,
} from './dto/bornes.dto';
import { Borne, StatutBorne } from './entities/borne.entity';
import { BornesRepository } from './bornes.repository';
import { ConfigurationBorne } from './configuration-borne';

export const DELAI_HORS_LIGNE_MS = 2 * 60 * 1000;

const USAGE_SIGNATURE_QR = 'qr-borne';
const PREFIXE_QR = 'TT1';

/** Résultat interne : le jeton ne sort jamais de l'API autrement que par le cookie. */
export interface AppairageEffectue {
  borne: Borne;
  jetonAppareil: string;
}

@Injectable()
export class BornesService {
  private readonly journal = new Logger(BornesService.name);

  constructor(
    private readonly bornes: BornesRepository,
    private readonly hachage: ServiceHachage,
    private readonly chiffrement: ServiceChiffrement,
    private readonly horloge: Horloge,
    private readonly transaction: GestionnaireTransaction,
    private readonly configuration: ConfigurationBorne,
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

  lister(filtre: FiltreBornesInput): Promise<PageBornes> {
    return this.bornes.lister(filtre.page, filtre.taillePage);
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
      jetonExpireLe: null,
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
  async appairer(entree: AppairerBorneInput): Promise<AppairageEffectue> {
    const empreinteCode = this.hachage.empreinte(entree.code);
    const jetonAppareil = this.hachage.genererJeton();

    const borne = await this.transaction.executer(async (manager) => {
      const candidate = await this.bornes.trouverEnAttenteParCodeVerrouille(
        empreinteCode,
        manager,
      );
      if (!candidate) throw this.codeInvalide();

      const maintenant = this.horloge.maintenant();
      Object.assign(candidate, {
        statut: StatutBorne.ACTIVE,
        codeAppairageHache: null,
        codeAppairageChiffre: null,
        jetonAppareilHache: this.hachage.empreinte(jetonAppareil),
        jetonExpireLe: new Date(
          maintenant.getTime() + this.configuration.dureeSessionMs,
        ),
        derniereActiviteLe: maintenant,
      });
      return this.bornes.sauvegarder(candidate, manager);
    });

    this.journal.log(`[appairer] borne ${borne.id} appairee`);
    return { borne, jetonAppareil };
  }

  /**
   * Identifie l'appareil par son jeton. Refuse un jeton inconnu, une borne révoquée ou
   * redevenue « en attente », une session arrivée à échéance et une borne silencieuse trop longtemps.
   * La révocation agit donc immédiatement : le haché du jeton est effacé en base.
   */
  async authentifierAppareil(jeton: string | undefined): Promise<Borne> {
    if (!jeton) throw this.sessionInvalide();

    const borne = await this.bornes.trouverParJetonHache(
      this.hachage.empreinte(jeton),
    );
    const maintenant = this.horloge.maintenant();
    if (
      !borne ||
      borne.statut !== StatutBorne.ACTIVE ||
      !borne.jetonExpireLe ||
      borne.jetonExpireLe <= maintenant ||
      this.estInactive(borne, maintenant)
    ) {
      throw this.sessionInvalide();
    }

    await this.bornes.enregistrerActivite(borne.id, maintenant);
    return borne;
  }

  /** QR courant de la borne : le serveur est seul juge du créneau, l'horloge de l'appareil ne compte pas. */
  emettreQr(borne: Borne): QrBorne {
    const maintenantMs = this.horloge.maintenant().getTime();
    const { rotationQrMs } = this.configuration;
    const creneau = Math.floor(maintenantMs / rotationQrMs);

    return {
      contenu: this.contenuQr(borne.id, creneau),
      expireDansMs: (creneau + 1) * rotationQrMs - maintenantMs,
      rotationSecondes: rotationQrMs / 1000,
      nomBorne: borne.nom,
      emplacementBorne: borne.emplacement,
    };
  }

  /**
   * Vérifie un QR scanné et renvoie la borne qui l'a émis. Accepte le créneau courant et le
   * précédent (le temps de scanner et d'envoyer). Servira au pointage.
   */
  async verifierQr(contenu: string): Promise<Borne> {
    const [prefixe, borneId, creneauTexte, signature] = contenu.split('.');
    const creneau = Number(creneauTexte);
    if (
      prefixe !== PREFIXE_QR ||
      !borneId ||
      !signature ||
      !Number.isInteger(creneau) ||
      !this.signatureValide(borneId, creneau, signature)
    ) {
      throw this.qrInvalide();
    }

    const creneauCourant = Math.floor(
      this.horloge.maintenant().getTime() / this.configuration.rotationQrMs,
    );
    if (creneau > creneauCourant || creneau < creneauCourant - 1) {
      throw this.qrInvalide();
    }

    const borne = await this.bornes.trouverParId(borneId);
    if (!borne || borne.statut !== StatutBorne.ACTIVE) throw this.qrInvalide();
    return borne;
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

  private contenuQr(borneId: string, creneau: number): string {
    return [PREFIXE_QR, borneId, creneau, this.signerQr(borneId, creneau)].join(
      '.',
    );
  }

  private signerQr(borneId: string, creneau: number): string {
    return this.chiffrement.signer(USAGE_SIGNATURE_QR, `${borneId}.${creneau}`);
  }

  private signatureValide(
    borneId: string,
    creneau: number,
    signature: string,
  ): boolean {
    const attendue = Buffer.from(this.signerQr(borneId, creneau));
    const recue = Buffer.from(signature);
    return attendue.length === recue.length && timingSafeEqual(attendue, recue);
  }

  private estInactive(borne: Borne, maintenant: Date): boolean {
    const derniere = borne.derniereActiviteLe;
    return (
      !derniere ||
      maintenant.getTime() - derniere.getTime() >
        this.configuration.inactiviteMs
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
      jetonExpireLe: null,
    });
  }

  private borneIntrouvable() {
    return erreur('BORNE_INTROUVABLE');
  }

  /** Même erreur pour un jeton inconnu, expiré ou révoqué : l'appareil retourne simplement à la saisie du code. */
  private sessionInvalide() {
    return erreur('SESSION_BORNE_INVALIDE');
  }

  private qrInvalide() {
    return erreur('QR_BORNE_INVALIDE');
  }

  private borneRevoquee() {
    return erreur('BORNE_REVOQUEE');
  }

  /** Même message pour un code faux ou déjà utilisé : on ne renseigne pas un attaquant. */
  private codeInvalide() {
    return erreur('CODE_APPAIRAGE_INVALIDE');
  }
}
