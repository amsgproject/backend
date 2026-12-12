import { Session, SessionRepository } from './session';

export class CancelSession {
  constructor(private readonly sessions: SessionRepository) {}

  async execute(sessionId: string): Promise<Session> {
    const session = await this.sessions.getById(sessionId);
    await this.sessions.delete(sessionId);
    return session;
  }
}
