import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { closeOnSignals } from './shared/close-on-signals.js';

const app = await NestFactory.create(AppModule);
closeOnSignals(app);
await app.listen(Number(process.env.PORT ?? 3000));
Logger.log(`API listening on ${await app.getUrl()}`, 'Main');
