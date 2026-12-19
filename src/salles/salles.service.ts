import { Injectable } from '@nestjs/common';
import { error } from '../commun/erreurs/catalogue-erreurs';
import { Room } from './entities/salle.entity';
import { RoomsRepository } from './salles.repository';
import { CreateRoomInput, UpdateRoomInput } from './dto/salle.dto';

@Injectable()
export class RoomsService {
  constructor(private readonly rooms: RoomsRepository) {}

  findAll(): Promise<Room[]> { return this.rooms.findAll(); }

  async findById(id: string): Promise<Room> {
    const room = await this.rooms.findById(id);
    if (!room) throw error('ROOM_NOT_FOUND');
    return room;
  }

  async create(input: CreateRoomInput): Promise<Room> {
    const existing = await this.rooms.findByName(input.name);
    if (existing) throw error('ROOM_NAME_TAKEN');
    const room = this.rooms.create({ name: input.name });
    return this.rooms.save(room);
  }

  async update(id: string, input: UpdateRoomInput): Promise<Room> {
    const room = await this.findById(id);
    if (input.name) {
      const conflict = await this.rooms.findByName(input.name);
      if (conflict && conflict.id !== id) throw error('ROOM_NAME_TAKEN');
      room.name = input.name;
    }
    return this.rooms.save(room);
  }

  async delete(id: string): Promise<void> {
    await this.findById(id);
    await this.rooms.softDelete(id);
  }
}
