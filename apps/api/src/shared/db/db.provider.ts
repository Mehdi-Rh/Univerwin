import { Inject, Injectable, type OnApplicationShutdown, type Provider } from '@nestjs/common';
import { createDb, type Database } from './db.js';

export const DB = Symbol('DB');

export const dbProvider: Provider = {
  provide: DB,
  useFactory: (): Database => {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set');
    return createDb(url);
  },
};

@Injectable()
export class DbShutdown implements OnApplicationShutdown {
  constructor(@Inject(DB) private readonly db: Database) {}

  async onApplicationShutdown(): Promise<void> {
    await this.db.destroy();
  }
}
