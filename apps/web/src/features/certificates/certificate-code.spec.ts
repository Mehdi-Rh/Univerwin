import { describe, expect, it } from 'vitest';
import {
  certificatePath,
  formatCode,
  formatIssueDate,
  isCodeShaped,
  isUnknownCode,
  normalizeCode,
  verificationLink,
} from './certificate-code';

describe('certificate code', () => {
  it.each([
    ['K7QM-4XPA-9TRB', 'K7QM4XPA9TRB'],
    ['k7qm 4xpa 9trb', 'K7QM4XPA9TRB'],
    ['  k7qm4xpa9trb ', 'K7QM4XPA9TRB'],
  ])('normalizes %s', (input, plain) => {
    expect(normalizeCode(input)).toBe(plain);
  });

  it.each([
    ['k7qm4xpa9trb', 'K7QM-4XPA-9TRB'],
    ['K7QM-4XPA-9TRB', 'K7QM-4XPA-9TRB'],
    ['abc', 'abc'],
  ])('formats %s', (input, shown) => {
    expect(formatCode(input)).toBe(shown);
  });

  it.each([
    ['K7QM-4XPA-9TRB', true],
    ['k7qm4xpa9trb', true],
    ['K7QM-4XPA', false],
    ['K7QM-4XPA-9TR!', false],
    ['', false],
  ])('shape of %s is %s', (input, ok) => {
    expect(isCodeShaped(input)).toBe(ok);
  });

  it('builds the path and the public link from any spelling', () => {
    expect(certificatePath('k7qm-4xpa-9trb')).toBe('/certificates/K7QM4XPA9TRB');
    expect(verificationLink('https://academie.test', 'K7QM-4XPA-9TRB')).toBe(
      'https://academie.test/certificates/K7QM4XPA9TRB',
    );
  });

  it.each([
    ['certificate_not_found', true],
    ['validation_failed', true],
    ['internal_error', false],
    [undefined, false],
  ])('unknown-code state for %s is %s', (code, unknown) => {
    expect(isUnknownCode(code)).toBe(unknown);
  });

  it('formats the date in French, in UTC', () => {
    expect(formatIssueDate('2026-12-02T23:30:00Z')).toBe('2 décembre 2026');
  });
});
