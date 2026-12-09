import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { SessionStore } from './session.store.js';

@Module({
  controllers: [AuthController],
  providers: [AuthService, SessionStore, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AuthModule {}
