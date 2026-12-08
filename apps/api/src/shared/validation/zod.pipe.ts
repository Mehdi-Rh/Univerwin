import type { ArgumentMetadata, PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { validationFailed } from '../errors/app-error.js';

const locations = { body: 'body', param: 'path', query: 'query', custom: 'input' } as const;

// Query strings arrive as text; the contract's only numeric query values are integers (limit).
function numericQueryValues(value: unknown): unknown {
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      typeof item === 'string' && /^-?\d+$/.test(item) ? Number(item) : item,
    ]),
  );
}

// R-API-08: validates one input (body, path params or query) with a generated zod schema.
export class ZodPipe<T extends z.ZodType> implements PipeTransform<unknown, z.output<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown, metadata: ArgumentMetadata): z.output<T> {
    const location = locations[metadata.type];
    const input = metadata.type === 'query' ? numericQueryValues(value) : value;
    const result = this.schema.safeParse(input);
    if (result.success) return result.data;
    throw validationFailed(
      result.error.issues.map((issue) => ({
        path: [location, ...issue.path.map(String)].join('.'),
        message: issue.message,
      })),
    );
  }
}
