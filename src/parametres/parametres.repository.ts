import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Setting } from './entities/parametre.entity';

@Injectable()
export class SettingsRepository {
  constructor(
    @InjectRepository(Setting)
    private readonly repository: Repository<Setting>,
  ) {}

  findAll(): Promise<Setting[]> {
    return this.repository.find();
  }

  findByKey(key: string): Promise<Setting | null> {
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore TS2589: TypeORM deep generic instantiation – pre-existing issue
    return this.repository.findOneBy({ key });
  }

  create(data: Partial<Setting>): Promise<Setting> {
    return this.repository.save(this.repository.create(data));
  }

  save(setting: Setting): Promise<Setting> {
    return this.repository.save(setting);
  }

  async softDelete(setting: Setting): Promise<void> {
    await this.repository.softRemove(setting);
  }
}
