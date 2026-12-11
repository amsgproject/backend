import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ClassIdGenerator } from '../school-class';

@Injectable()
export class UuidClassIdGenerator implements ClassIdGenerator {
  next(): string {
    return randomUUID();
  }
}
