import { Injectable, Logger } from '@nestjs/common';

export interface Courriel {
  destinataire: string;
  sujet: string;
  texte: string;
}

const URL_RESEND = 'https://api.resend.com/emails';
const DELAI_MAX_MS = 10_000;

/**
 * Envoi de courriels via Resend (API HTTP, sans dépendance supplémentaire).
 * Sans clé API, hors production, le courriel est seulement écrit dans les logs.
 */
@Injectable()
export class ServiceCourriel {
  private readonly journal = new Logger(ServiceCourriel.name);

  async envoyer(courriel: Courriel): Promise<void> {
    const cle = process.env.RESEND_API_KEY;
    if (!cle) {
      this.simuler(courriel);
      return;
    }

    const { destinataire, sujet } = this.appliquerRedirection(courriel);
    const reponse = await fetch(URL_RESEND, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cle}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.COURRIEL_EXPEDITEUR ?? 'onboarding@resend.dev',
        to: [destinataire],
        subject: sujet,
        text: courriel.texte,
      }),
      signal: AbortSignal.timeout(DELAI_MAX_MS),
    });

    if (!reponse.ok) {
      const detail = await reponse.text().catch(() => '');
      this.journal.error(
        `[envoyer] echec de l'envoi, statut ${reponse.status} : ${detail.slice(0, 300)}`,
      );
      throw new Error(`Envoi du courriel refuse (statut ${reponse.status})`);
    }
    this.journal.log(`[envoyer] courriel envoye a ${courriel.destinataire}`);
  }

  /** Développement uniquement : tout part vers une seule boîte (la seule autorisée sans domaine vérifié). */
  private appliquerRedirection(courriel: Courriel): {
    destinataire: string;
    sujet: string;
  } {
    const redirection = process.env.COURRIEL_REDIRECTION;
    if (!redirection || process.env.NODE_ENV === 'production') {
      return { destinataire: courriel.destinataire, sujet: courriel.sujet };
    }
    return {
      destinataire: redirection,
      sujet: `[pour ${courriel.destinataire}] ${courriel.sujet}`,
    };
  }

  private simuler(courriel: Courriel): void {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('RESEND_API_KEY est obligatoire en production');
    }
    this.journal.warn(
      `[envoyer] RESEND_API_KEY absente : courriel simule pour ${courriel.destinataire}\n${courriel.sujet}\n${courriel.texte}`,
    );
  }
}
