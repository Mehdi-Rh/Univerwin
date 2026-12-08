import { Global, Module } from '@nestjs/common';
import { Clock } from './clock.js';
import { DB, DbShutdown, dbProvider } from './db/db.provider.js';

@Global()
@Module({
  providers: [dbProvider, DbShutdown, Clock],
  exports: [DB, Clock],
})
export class SharedModule {}
