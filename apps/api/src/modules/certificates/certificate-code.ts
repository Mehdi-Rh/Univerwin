import { randomBytes } from 'node:crypto';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const CODE_LENGTH = 12;

/** A-26, NFR-EDU-2: 12 random base32 characters (60 bits), so a code can't be guessed from another. */
export function newCertificateCode(): string {
  // 256 is a multiple of 32, so `byte % 32` keeps every character equally likely.
  return Array.from(randomBytes(CODE_LENGTH), (byte) => BASE32[byte % 32]).join('');
}

/** The route accepts `xxxx-xxxx-xxxx` or plain, any case; codes are stored plain and upper case. */
export function normalizeCertificateCode(code: string): string {
  return code.replaceAll('-', '').toUpperCase();
}
