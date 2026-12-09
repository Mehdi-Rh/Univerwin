import { describe, expect, it } from 'vitest';
import { newCertificateCode, normalizeCertificateCode } from './certificate-code.js';

describe('certificate code', () => {
  it('is 12 base32 characters and two codes in a row are not sequential @critical', () => {
    const codes = Array.from({ length: 50 }, newCertificateCode);
    for (const code of codes) expect(code).toMatch(/^[A-Z2-7]{12}$/);
    for (let i = 1; i < codes.length; i++) {
      expect(codes[i]?.slice(0, 11)).not.toBe(codes[i - 1]?.slice(0, 11));
    }
  });

  it.each([
    ['ABCD-EFGH-2345', 'ABCDEFGH2345'],
    ['abcd-efgh-2345', 'ABCDEFGH2345'],
    ['abcdefgh2345', 'ABCDEFGH2345'],
    ['ABCDEFGH2345', 'ABCDEFGH2345'],
  ])('normalizes %s to %s', (given, stored) => {
    expect(normalizeCertificateCode(given)).toBe(stored);
  });
});
