import { zErrorCode } from '@univerwin/contracts/zod';
import { describe, expect, it } from 'vitest';
import { errorCodes } from './error-codes.js';

describe('error codes', () => {
  it('are exactly the contract ErrorCode enum', () => {
    expect([...errorCodes]).toEqual(zErrorCode.options);
  });
});
