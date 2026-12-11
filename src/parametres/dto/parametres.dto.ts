import { Field, InputType, Int, ObjectType } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import { IsInt, IsNotEmpty, IsString, MaxLength } from 'class-validator';

@ObjectType('Setting', {
  description: "Paramètre global à l'école, avec sa valeur actuelle",
})
export class SettingView {
  @Field({ description: 'Identifiant stable du paramètre' })
  key: string;

  @Field({ description: 'Fonctionnalité qui utilise le paramètre' })
  group: string;

  @Field()
  label: string;

  @Field()
  description: string;

  @Field(() => String, { description: 'SECONDS ou MINUTES' })
  unit: string;

  @Field(() => Int, { description: 'Valeur appliquée' })
  value: number;

  @Field(() => Int)
  defaultValue: number;

  @Field(() => Int)
  min: number;

  @Field(() => Int)
  max: number;

  @Field({
    description: "Vrai si l'administrateur a changé la valeur par défaut",
  })
  customized: boolean;
}

@InputType()
export class UpdateSettingInput {
  @Field()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  key: string;

  @Field(() => Int)
  @IsInt()
  value: number;
}
