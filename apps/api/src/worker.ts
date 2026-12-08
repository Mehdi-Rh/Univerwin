import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { WorkerModule } from './worker.module.js';
import { closeOnSignals } from './shared/close-on-signals.js';

const app = await NestFactory.createApplicationContext(WorkerModule);
closeOnSignals(app);
Logger.log('Worker ready', 'Worker');
