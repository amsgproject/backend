import { Session, SessionRepository } from './session';

export class UnassignSessionTeacher {
  constructor(private readonly sessions: SessionRepository) {}

  async execute(sessionId: string): Promise<Session> {
    const session = await this.sessions.getById(sessionId);
    const unassigned = session.unassignTeacher();
    await this.sessions.save(unassigned);
    return unassigned;
  }
}
