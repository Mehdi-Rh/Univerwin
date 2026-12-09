import type { IncomingMessage } from 'node:http';
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Session } from './session.store.js';

export interface AuthRequest extends IncomingMessage {
  session?: Session;
}

// The session the global guard attached; only on routes with a @Permission.
export const CurrentSession = createParamDecorator(
  (_: unknown, context: ExecutionContext): Session => {
    const session = context.switchToHttp().getRequest<AuthRequest>().session;
    if (!session) throw new Error('CurrentSession used on a route without a session');
    return session;
  },
);
