import { Injectable, Logger } from '@nestjs/common';

export interface Email {
  recipient: string;
  subject: string;
  text: string;
}

const URL_RESEND = 'https://api.resend.com/emails';
const MAX_DELAY_MS = 10_000;

/**
 * Envoi de courriels via Resend (API HTTP, sans dépendance supplémentaire).
 * Sans clé API, hors production, le courriel est seulement écrit dans les logs.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  async send(email: Email): Promise<void> {
    const key = process.env.RESEND_API_KEY;
    if (!key) {
      this.simulate(email);
      return;
    }

    const { recipient, subject } = this.applyRedirect(email);
    const response = await fetch(URL_RESEND, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.COURRIEL_EXPEDITEUR ?? 'onboarding@resend.dev',
        to: [recipient],
        subject: subject,
        text: email.text,
      }),
      signal: AbortSignal.timeout(MAX_DELAY_MS),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      this.logger.error(
        `[send] echec de l'envoi, statut ${response.status} : ${detail.slice(0, 300)}`,
      );
      throw new Error(`Envoi du courriel refuse (statut ${response.status})`);
    }
    this.logger.log(`[send] courriel envoye a ${email.recipient}`);
  }

  /** Développement uniquement : tout part vers une seule boîte (la seule autorisée sans domaine vérifié). */
  private applyRedirect(email: Email): {
    recipient: string;
    subject: string;
  } {
    const redirect = process.env.COURRIEL_REDIRECTION;
    if (!redirect || process.env.NODE_ENV === 'production') {
      return { recipient: email.recipient, subject: email.subject };
    }
    return {
      recipient: redirect,
      subject: `[pour ${email.recipient}] ${email.subject}`,
    };
  }

  private simulate(email: Email): void {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('RESEND_API_KEY est obligatoire en production');
    }
    this.logger.warn(
      `[send] RESEND_API_KEY absente : courriel simule pour ${email.recipient}\n${email.subject}\n${email.text}`,
    );
  }
}
