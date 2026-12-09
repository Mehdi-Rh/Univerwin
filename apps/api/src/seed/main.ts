import 'reflect-metadata';
import { Logger, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FFPROBE, ffprobeProvider, type RunFfprobe } from '../modules/media/ffprobe.js';
import { DB } from '../shared/db/db.provider.js';
import type { Database } from '../shared/db/db.js';
import { SharedModule } from '../shared/shared.module.js';
import { Storage } from '../shared/storage/storage.js';
import { seed } from './seed.js';

@Module({ imports: [SharedModule], providers: [ffprobeProvider] })
class SeedModule {}

const mediaDir = process.argv[2];
if (!mediaDir) throw new Error('Usage: node dist/seed/main.js <media folder>');

const app = await NestFactory.createApplicationContext(SeedModule);
try {
  const result = await seed({
    db: app.get<Database>(DB),
    storage: app.get(Storage),
    ffprobe: app.get<RunFfprobe>(FFPROBE),
    mediaDir,
    now: new Date(),
  });
  Logger.log(result === 'seeded' ? 'Demo data loaded' : 'Demo data already there', 'Seed');
} finally {
  await app.close();
}
