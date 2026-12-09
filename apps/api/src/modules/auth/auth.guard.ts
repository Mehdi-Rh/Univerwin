import type { ServerResponse } from 'node:http';
import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppError } from '../../shared/errors/app-error.js';
import { abilityFor } from './abilities.js';
import { IS_PUBLIC, PERMISSION, type RequiredPermission } from './access.decorators.js';
import { readSessionId, sessionCookie } from './cookie.js';
import type { AuthRequest } from './current-session.js';
import { SessionStore } from './session.store.js';

// R-AU-02: global guard; a handler without @Public or an allowing @Permission is refused.
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionStore,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const handler = context.getHandler();
    if (this.reflector.get<boolean | undefined>(IS_PUBLIC, handler)) return true;
    const http = context.switchToHttp();
    const request = http.getRequest<AuthRequest>();
    const sessionId = readSessionId(request.headers.cookie);
    const session = sessionId ? await this.sessions.touch(sessionId) : null;
    if (!session) throw new AppError('unauthenticated', 401);
    // The cookie slides with the Valkey TTL.
    http.getResponse<ServerResponse>().setHeader('Set-Cookie', sessionCookie(session.id));
    const permission = this.reflector.get<RequiredPermission | undefined>(PERMISSION, handler);
    if (!permission || abilityFor(session.role).cannot(...permission)) {
      throw new AppError('forbidden', 403);
    }
    request.session = session;
    return true;
  }
}
