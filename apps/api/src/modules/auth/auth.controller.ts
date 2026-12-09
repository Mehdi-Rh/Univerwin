import type { ServerResponse } from 'node:http';
import { Body, Controller, Get, HttpCode, Ip, Post, Res } from '@nestjs/common';
import { zAuthLoginBody } from '@univerwin/contracts/zod';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission, Public } from './access.decorators.js';
import type { LoginInput, Me } from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import { clearedSessionCookie, sessionCookie } from './cookie.js';
import { CurrentSession } from './current-session.js';
import type { Session } from './session.store.js';

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('v1/auth/login')
  @HttpCode(200)
  async login(
    @Body(new ZodPipe(zAuthLoginBody)) body: LoginInput,
    @Ip() ip: string,
    @Res({ passthrough: true }) res: ServerResponse,
  ): Promise<Me> {
    const { sessionId, me } = await this.auth.login(body, ip);
    res.setHeader('Set-Cookie', sessionCookie(sessionId));
    return me;
  }

  @Permission('write', 'Session')
  @Post('v1/auth/logout')
  @HttpCode(204)
  async logout(
    @CurrentSession() session: Session,
    @Res({ passthrough: true }) res: ServerResponse,
  ): Promise<void> {
    await this.auth.logout(session.id);
    res.setHeader('Set-Cookie', clearedSessionCookie());
  }

  @Permission('read', 'Session')
  @Get('v1/me')
  me(@CurrentSession() session: Session): Promise<Me> {
    return this.auth.me(session.userId);
  }
}
