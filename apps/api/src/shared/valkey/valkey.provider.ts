import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationShutdown,
  type Provider,
} from '@nestjs/common';
import { Redis } from 'ioredis';
import { AppError } from '../errors/app-error.js';

export const VALKEY = Symbol('VALKEY');

const logger = new Logger('Valkey');

export function createValkey(url: string): Redis {
  // Fail fast when Valkey is down, so requests get a 503 instead of hanging (NFR-CONS-1).
  const client = new Redis(url, { maxRetriesPerRequest: 1, commandTimeout: 2000 });
  client.on('error', (error: Error) => logger.warn(error.message));
  return client;
}

export const valkeyProvider: Provider = {
  provide: VALKEY,
  useFactory: (): Redis => {
    const url = process.env.VALKEY_URL;
    if (!url) throw new Error('VALKEY_URL is not set');
    return createValkey(url);
  },
};

@Injectable()
export class ValkeyShutdown implements OnApplicationShutdown {
  constructor(@Inject(VALKEY) private readonly valkey: Redis) {}

  onApplicationShutdown(): void {
    this.valkey.disconnect();
  }
}

// CP stance (R-ED-11): when Valkey can't answer, refuse the request rather than guess.
export async function orUnavailable<T>(command: Promise<T>): Promise<T> {
  try {
    return await command;
  } catch {
    throw new AppError('service_unavailable', 503);
  }
}
