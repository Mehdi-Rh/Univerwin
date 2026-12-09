import { Module } from '@nestjs/common';
import { AuthModule } from './modules/auth/auth.module.js';
import { ContentModule } from './modules/content/content.module.js';
import { SharedModule } from './shared/shared.module.js';

@Module({ imports: [SharedModule, AuthModule, ContentModule] })
export class AppModule {}
