import { UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PermissionsGuard } from '../commun/auth/garde-permissions';
import { Can } from '../commun/auth/peut.decorateur';
import { RoomsService } from './salles.service';
import { Room } from './entities/salle.entity';
import { CreateRoomInput, UpdateRoomInput } from './dto/salle.dto';

@Resolver(() => Room)
@UseGuards(PermissionsGuard)
export class RoomsResolver {
  constructor(private readonly service: RoomsService) {}

  @Can('read', 'Room')
  @Query(() => [Room], { name: 'rooms' })
  findAll(): Promise<Room[]> { return this.service.findAll(); }

  @Can('create', 'Room')
  @Mutation(() => Room)
  createRoom(@Args('input') input: CreateRoomInput): Promise<Room> {
    return this.service.create(input);
  }

  @Can('update', 'Room')
  @Mutation(() => Room)
  updateRoom(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateRoomInput,
  ): Promise<Room> {
    return this.service.update(id, input);
  }

  @Can('delete', 'Room')
  @Mutation(() => Boolean)
  async deleteRoom(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    await this.service.delete(id);
    return true;
  }
}
