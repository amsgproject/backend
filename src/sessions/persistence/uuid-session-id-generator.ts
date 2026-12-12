import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { TeachingSessionIdGenerator } from '../session';

@Injectable()
export class UuidSessionIdGenerator implements TeachingSessionIdGenerator {
  next(): string {
    return randomUUID();
  }
}
