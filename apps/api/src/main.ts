import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { closeOnSignals } from './shared/close-on-signals.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
// nginx is the one proxy hop; the login rate limit needs the real client IP.
app.set('trust proxy', 1);
closeOnSignals(app);
await app.listen(Number(process.env.PORT ?? 3000));
Logger.log(`API listening on ${await app.getUrl()}`, 'Main');
