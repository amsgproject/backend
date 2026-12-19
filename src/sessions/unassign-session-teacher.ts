import { TeachingSession, TeachingSessionRepository } from './session';

export class UnassignSessionTeacher {
  constructor(private readonly sessions: TeachingSessionRepository) {}

  async execute(sessionId: string): Promise<TeachingSession> {
    const session = await this.sessions.getById(sessionId);
    const unassigned = session.unassignTeacher();
    await this.sessions.save(unassigned);
    return unassigned;
  }
}
