import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { PaginationInput } from '../../commun/pagination/pagination.input';
import {
  ClassDescription,
  NoClassDescription,
  TextClassDescription,
} from '../class-description';
import { SchoolClass } from '../school-class';

@ObjectType('SchoolClass', { description: "Classe de l'établissement" })
export class SchoolClassType {
  @Field(() => ID)
  readonly id: string;

  @Field()
  readonly name: string;

  @Field(() => String, { nullable: true })
  readonly description?: string;

  @Field(() => ID, {
    nullable: true,
    description: 'Identifiant du programme suivi (absent si aucun programme)',
  })
  readonly assignedProgramId?: string;

  constructor(schoolClass: SchoolClass) {
    const view = schoolClass.toView();
    this.id = view.id;
    this.name = view.name;
    this.description = view.description.fold<string | undefined>(
      () => undefined,
      (text) => text,
    );
    this.assignedProgramId = view.assignedProgram.fold<string | undefined>(
      () => undefined,
      (programId) => programId,
    );
  }
}

@ObjectType('SchoolClassPage', { description: 'Liste paginée des classes' })
export class SchoolClassPageType {
  @Field(() => [SchoolClassType])
  readonly elements: ReadonlyArray<SchoolClassType>;

  @Field(() => Int)
  readonly total: number;

  constructor(elements: ReadonlyArray<SchoolClass>, total: number) {
    this.elements = elements.map(
      (schoolClass) => new SchoolClassType(schoolClass),
    );
    this.total = total;
  }
}

@InputType('SchoolClassFilterInput')
export class SchoolClassFilterInput extends PaginationInput {}

@InputType('AssignProgramInput')
export class AssignProgramInput {
  @Field(() => ID)
  @IsString()
  @IsNotEmpty()
  classId!: string;

  @Field(() => ID)
  @IsString()
  @IsNotEmpty()
  programId!: string;
}

@InputType('CreateSchoolClassInput')
export class CreateSchoolClassInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  name!: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  description?: string;

  toDescription(): ClassDescription {
    return this.description === undefined
      ? new NoClassDescription()
      : new TextClassDescription(this.description);
  }
}

@InputType('UpdateSchoolClassInput')
export class UpdateSchoolClassInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  name!: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  description?: string;

  toDescription(): ClassDescription {
    return this.description === undefined
      ? new NoClassDescription()
      : new TextClassDescription(this.description);
  }
}
