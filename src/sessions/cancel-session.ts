import { TeachingSession, TeachingSessionRepository } from './session';

export class CancelSession {
  constructor(private readonly sessions: TeachingSessionRepository) {}

  async execute(sessionId: string): Promise<TeachingSession> {
    const session = await this.sessions.getById(sessionId);
    return this.sessions.writeForClass(
      session.toView().classId,
      async (sessions) => {
        const current = await sessions.getById(sessionId);
        await sessions.delete(sessionId);
        return current;
      },
    );
  }
}
