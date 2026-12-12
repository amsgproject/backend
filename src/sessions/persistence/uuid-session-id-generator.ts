import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { SessionIdGenerator } from '../session';

@Injectable()
export class UuidSessionIdGenerator implements SessionIdGenerator {
  next(): string {
    return randomUUID();
  }
}
