import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationInput } from '../../commun/pagination/pagination.input';
import { TeachingView } from '../curriculum';
import { Program } from '../program';
import {
  NoDescription,
  ProgramDescription,
  TextDescription,
} from '../program-description';

@ObjectType('Teaching', {
  description: 'Enseignement composant la maquette pédagogique',
})
export class TeachingType {
  @Field(() => ID)
  readonly courseId: string;

  @Field(() => Int, { description: 'Volume horaire annuel en heures entières' })
  readonly annualHours: number;

  constructor(view: TeachingView) {
    this.courseId = view.courseId;
    this.annualHours = view.annualHours;
  }
}

@ObjectType('Program', { description: 'Programme pédagogique et sa maquette' })
export class ProgramType {
  @Field(() => ID)
  readonly id: string;

  @Field()
  readonly title: string;

  @Field(() => String, { nullable: true })
  readonly description?: string;

  private readonly preloadedTeachings: ReadonlyArray<TeachingView>;

  constructor(program: Program) {
    const view = program.toView();
    this.id = view.id;
    this.title = view.title;
    this.description = view.description.fold<string | undefined>(
      () => undefined,
      (text) => text,
    );
    this.preloadedTeachings = view.teachings;
  }

  fallbackTeachings(): ReadonlyArray<TeachingView> {
    return this.preloadedTeachings;
  }
}

@ObjectType('ProgramPage', { description: 'Liste paginée des programmes' })
export class ProgramPageType {
  @Field(() => [ProgramType])
  readonly elements: ReadonlyArray<ProgramType>;

  @Field(() => Int)
  readonly total: number;

  constructor(elements: ReadonlyArray<Program>, total: number) {
    this.elements = elements.map((program) => new ProgramType(program));
    this.total = total;
  }
}

@InputType('ProgramFilterInput')
export class ProgramFilterInput extends PaginationInput {}

@InputType('TeachingInput')
export class TeachingInputDto {
  @Field(() => ID)
  @IsString()
  @IsNotEmpty()
  courseId!: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  annualHours!: number;
}

@InputType('CreateProgramInput')
export class CreateProgramInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  title!: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  description?: string;

  @Field(() => [TeachingInputDto], { nullable: true })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TeachingInputDto)
  teachings?: TeachingInputDto[];

  toDescription(): ProgramDescription {
    return this.description === undefined
      ? new NoDescription()
      : new TextDescription(this.description);
  }

  toTeachings(): ReadonlyArray<TeachingInputDto> {
    return this.teachings ?? [];
  }
}

@InputType('UpdateProgramInput')
export class UpdateProgramInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  title!: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  description?: string;

  toDescription(): ProgramDescription {
    return this.description === undefined
      ? new NoDescription()
      : new TextDescription(this.description);
  }
}

@InputType('AddTeachingInput')
export class AddTeachingInput {
  @Field(() => ID)
  @IsString()
  @IsNotEmpty()
  courseId!: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  annualHours!: number;
}

@InputType('UpdateTeachingHoursInput')
export class UpdateTeachingHoursInput {
  @Field(() => ID)
  @IsString()
  @IsNotEmpty()
  courseId!: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  annualHours!: number;
}

@InputType('RemoveTeachingInput')
export class RemoveTeachingInput {
  @Field(() => ID)
  @IsString()
  @IsNotEmpty()
  courseId!: string;
}
