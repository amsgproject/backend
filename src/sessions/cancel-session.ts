import { TeachingSession, TeachingSessionRepository } from './session';

export class CancelSession {
  constructor(private readonly sessions: TeachingSessionRepository) {}

  async execute(sessionId: string): Promise<TeachingSession> {
    const session = await this.sessions.getById(sessionId);
    await this.sessions.delete(sessionId);
    return session;
  }
}
