import { Global, Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Clock } from './clock.js';
import { DB, DbShutdown, dbProvider } from './db/db.provider.js';
import { ProblemFilter } from './errors/problem.filter.js';
import { VALKEY, ValkeyShutdown, valkeyProvider } from './valkey/valkey.provider.js';

@Global()
@Module({
  providers: [
    dbProvider,
    DbShutdown,
    valkeyProvider,
    ValkeyShutdown,
    Clock,
    { provide: APP_FILTER, useClass: ProblemFilter },
  ],
  exports: [DB, VALKEY, Clock],
})
export class SharedModule {}
