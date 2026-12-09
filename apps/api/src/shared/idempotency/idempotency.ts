import { createHash } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { createParamDecorator, Inject, Injectable, type ExecutionContext } from '@nestjs/common';
import { zUuid } from '@univerwin/contracts/zod';
import type { Redis } from 'ioredis';
import { AppError, validationFailed } from '../errors/app-error.js';
import { VALKEY, orUnavailable } from '../valkey/valkey.provider.js';

// Long enough for any request to finish; a crashed request frees its key after this.
const RUNNING_SECONDS = 60;
const RESPONSE_SECONDS = 24 * 60 * 60;

interface Entry {
  fingerprint: string;
  response?: unknown;
}

// 06b deep review #6: the `Idempotency-Key` header, a UUID (Express gives header names in lower case).
export const IdempotencyKey = createParamDecorator(
  (_: unknown, context: ExecutionContext): string => {
    const value = context.switchToHttp().getRequest<IncomingMessage>().headers['idempotency-key'];
    const parsed = zUuid.safeParse(value);
    if (parsed.success) return parsed.data;
    throw validationFailed([
      { path: 'header.Idempotency-Key', message: parsed.error.issues[0]?.message ?? 'Invalid' },
    ]);
  },
);

// R-API-07, NFR-REL-3: a repeated request with the same key gets the first response, never a second run.
@Injectable()
export class Idempotency {
  constructor(@Inject(VALKEY) private readonly valkey: Redis) {}

  /** `scope` = user + route; the body decides whether a repeat is the same request. */
  async run<T>(scope: string, key: string, body: unknown, handler: () => Promise<T>): Promise<T> {
    const id = `idempotency:${scope}:${key}`;
    const fingerprint = createHash('sha256').update(JSON.stringify(body)).digest('hex');
    const running: Entry = { fingerprint };
    const claimed = await orUnavailable(
      this.valkey.set(id, JSON.stringify(running), 'EX', RUNNING_SECONDS, 'NX'),
    );
    if (claimed !== 'OK') return this.replay<T>(id, fingerprint);

    let response: T;
    try {
      response = await handler();
    } catch (error) {
      // A failed request stores nothing, so the client can fix it and retry; the key expires anyway.
      await this.valkey.del(id).catch(() => undefined);
      throw error;
    }
    const done: Entry = { fingerprint, response };
    await orUnavailable(this.valkey.set(id, JSON.stringify(done), 'EX', RESPONSE_SECONDS));
    return response;
  }

  private async replay<T>(id: string, fingerprint: string): Promise<T> {
    const stored = await orUnavailable(this.valkey.get(id));
    // Gone between the two calls: the first request just failed, so the client may retry.
    if (stored === null) throw new AppError('request_in_progress', 409);
    const entry = JSON.parse(stored) as Entry;
    if (entry.fingerprint !== fingerprint) throw new AppError('idempotency_key_reused', 409);
    if (!('response' in entry)) throw new AppError('request_in_progress', 409);
    return entry.response as T;
  }
}
