import { zAuthLoginBody } from '@univerwin/contracts/zod';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { loginBody } from './auth.schemas.js';

describe('auth schemas', () => {
  it('the login body matches the contract', () => {
    expect(z.toJSONSchema(loginBody)).toEqual(z.toJSONSchema(zAuthLoginBody));
  });
});
