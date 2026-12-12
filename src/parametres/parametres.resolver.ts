import { UseGuards } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { RolesGuard } from '../commun/auth/garde-roles';
import { Role } from '../commun/auth/role.enum';
import { Roles } from '../commun/auth/roles.decorateur';
import { AuthenticatedUser } from '../commun/auth/utilisateur-authentifie';
import { CurrentUser } from '../commun/auth/utilisateur-courant.decorateur';
import { SettingView, UpdateSettingInput } from './dto/parametres.dto';
import { SettingsService } from './parametres.service';

@Resolver(() => SettingView)
@UseGuards(RolesGuard)
@Roles(Role.ADMIN)
export class SettingsResolver {
  constructor(private readonly settings: SettingsService) {}

  @Query(() => [SettingView], {
    name: 'settings',
    description: "Paramètres de l'école avec leur valeur actuelle",
  })
  list(): Promise<SettingView[]> {
    return this.settings.list();
  }

  @Mutation(() => SettingView, {
    description:
      "Change la valeur d'un paramètre (bornes comprises, sans redémarrage)",
  })
  updateSetting(
    @Args('input') input: UpdateSettingInput,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SettingView> {
    return this.settings.update(input.key, input.value, user.id);
  }

  @Mutation(() => SettingView, {
    description: 'Remet un paramètre à sa valeur par défaut',
  })
  resetSetting(@Args('key') key: string): Promise<SettingView> {
    return this.settings.reset(key);
  }
}
