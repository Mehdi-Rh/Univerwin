import { Inject, Injectable } from '@nestjs/common';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { AppError } from '../../shared/errors/app-error.js';
import { toRole } from './abilities.js';
import type { LoginInput, Me } from './auth.schemas.js';
import { LoginLimiter } from './login-limiter.js';
import { hashPassword, verifyPassword } from './password.js';
import { SessionStore } from './session.store.js';

// Unknown emails still pay for one hash check, so timing doesn't tell which emails exist.
const unknownUserHash = hashPassword('no user has this password');

@Injectable()
export class AuthService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly sessions: SessionStore,
    private readonly limiter: LoginLimiter,
  ) {}

  async login(input: LoginInput, ip: string): Promise<{ sessionId: string; me: Me }> {
    await this.limiter.assertAllowed(input.email, ip);
    const user = await this.users()
      .select('passwordHash')
      .where((eb) => eb(eb.fn('lower', ['email']), '=', input.email.toLowerCase()))
      .executeTakeFirst();
    const valid = await verifyPassword(
      input.password,
      user?.passwordHash ?? (await unknownUserHash),
    );
    if (!user || !valid) {
      await this.limiter.recordFailure(input.email, ip);
      throw new AppError('invalid_credentials', 401);
    }
    await this.limiter.reset(input.email, ip);
    const me = { id: user.id, name: user.name, email: user.email, role: toRole(user.role) };
    return { sessionId: await this.sessions.create(me.id, me.role), me };
  }

  async me(userId: string): Promise<Me> {
    const user = await this.users().where('id', '=', userId).executeTakeFirst();
    if (!user) throw new AppError('unauthenticated', 401);
    return { ...user, role: toRole(user.role) };
  }

  async logout(sessionId: string): Promise<void> {
    await this.sessions.destroy(sessionId);
  }

  // NFR-EDU-4: only what /v1/me shows leaves the table.
  private users() {
    return this.db.selectFrom('users').select(['id', 'name', 'email', 'role']);
  }
}
