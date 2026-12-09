import { randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { z } from 'zod';
import { orUnavailable, VALKEY } from '../../shared/valkey/valkey.provider.js';
import type { Role } from './abilities.js';
import { SESSION_TTL_SECONDS } from './cookie.js';

export interface Session {
  id: string;
  userId: string;
  role: Role;
}

const stored = z.object({ userId: z.string(), role: z.enum(['admin', 'learner']) });

const key = (sessionId: string) => `session:${sessionId}`;

// R-AU-01: an opaque random id; what it means lives only in Valkey.
@Injectable()
export class SessionStore {
  constructor(@Inject(VALKEY) private readonly valkey: Redis) {}

  async create(userId: string, role: Role): Promise<string> {
    const id = randomBytes(32).toString('base64url');
    const value = JSON.stringify({ userId, role });
    await orUnavailable(this.valkey.set(key(id), value, 'EX', SESSION_TTL_SECONDS));
    return id;
  }

  // A-03: every use pushes the expiry 7 days ahead (sliding TTL).
  async touch(id: string): Promise<Session | null> {
    const value = await orUnavailable(this.valkey.getex(key(id), 'EX', SESSION_TTL_SECONDS));
    if (value === null) return null;
    return { id, ...stored.parse(JSON.parse(value)) };
  }

  async destroy(id: string): Promise<void> {
    await orUnavailable(this.valkey.del(key(id)));
  }
}
