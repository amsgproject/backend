import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Room } from './entities/salle.entity';

@Injectable()
export class RoomsRepository {
  constructor(@InjectRepository(Room) private readonly repo: Repository<Room>) {}

  findAll(): Promise<Room[]> {
    return (this.repo as any).find({ order: { name: 'ASC' } });
  }

  findById(id: string): Promise<Room | null> {
    return (this.repo as any).findOneBy({ id });
  }

  findByName(name: string): Promise<Room | null> {
    return (this.repo as any).findOneBy({ name });
  }

  save(room: Room): Promise<Room> {
    return this.repo.save(room);
  }

  create(data: Partial<Room>): Room {
    return this.repo.create(data);
  }

  async softDelete(id: string): Promise<void> {
    await this.repo.softDelete(id);
  }
}
