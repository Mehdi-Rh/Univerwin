import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { AppError } from '../../shared/errors/app-error.js';
import { orUnavailable, VALKEY } from '../../shared/valkey/valkey.provider.js';

const MAX_FAILURES = 5;
const WINDOW_SECONDS = 15 * 60;

const key = (email: string, ip: string) => `login-failures:${email.toLowerCase()}:${ip}`;

// NFR-EDU-9: after 5 wrong passwords for one email from one IP, wait 15 minutes.
@Injectable()
export class LoginLimiter {
  constructor(@Inject(VALKEY) private readonly valkey: Redis) {}

  async assertAllowed(email: string, ip: string): Promise<void> {
    const failures = await orUnavailable(this.valkey.get(key(email, ip)));
    if (Number(failures) >= MAX_FAILURES) throw new AppError('too_many_login_attempts', 429);
  }

  async recordFailure(email: string, ip: string): Promise<void> {
    const k = key(email, ip);
    await orUnavailable(this.valkey.multi().incr(k).expire(k, WINDOW_SECONDS, 'NX').exec());
  }

  async reset(email: string, ip: string): Promise<void> {
    await orUnavailable(this.valkey.del(key(email, ip)));
  }
}
