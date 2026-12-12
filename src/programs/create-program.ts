import { CourseCatalog, Curriculum, TeachingInput } from './curriculum';
import { IdGenerator, Program, ProgramRepository } from './program';
import { ProgramDescription } from './program-description';

export class CreateProgram {
  constructor(
    private readonly programs: ProgramRepository,
    private readonly courseCatalog: CourseCatalog,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(
    title: string,
    description: ProgramDescription,
    teachings: ReadonlyArray<TeachingInput>,
  ): Promise<Program> {
    const curriculum = teachings.reduce(
      (built, teaching) => built.add(teaching.courseId, teaching.annualHours),
      new Curriculum([]),
    );
    await curriculum.verifyIn(this.courseCatalog);
    const program = new Program(
      this.idGenerator.next(),
      title,
      description,
      curriculum,
    );
    await this.programs.save(program);
    return program;
  }
}
