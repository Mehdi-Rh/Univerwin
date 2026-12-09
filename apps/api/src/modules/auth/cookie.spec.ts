import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearedSessionCookie, readSessionId, sessionCookie } from './cookie.js';

const id = 'a'.repeat(43);

describe('session cookie', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is httpOnly, SameSite=Lax, lives 7 days, not Secure by default', () => {
    vi.stubEnv('COOKIE_SECURE', 'false');
    expect(sessionCookie(id)).toBe(`sid=${id}; Path=/; Max-Age=604800; HttpOnly; SameSite=Lax`);
  });

  it('is Secure when COOKIE_SECURE=true', () => {
    vi.stubEnv('COOKIE_SECURE', 'true');
    expect(sessionCookie(id)).toMatch(/; Secure$/);
    expect(clearedSessionCookie()).toMatch(/; Secure$/);
  });

  it('clears with Max-Age=0', () => {
    expect(clearedSessionCookie()).toMatch(/^sid=; Path=\/; Max-Age=0; HttpOnly; SameSite=Lax/);
  });

  it('reads only a well-formed session id', () => {
    expect(readSessionId(`theme=dark; sid=${id}`)).toBe(id);
    expect(readSessionId(undefined)).toBeNull();
    expect(readSessionId('sid=short')).toBeNull();
    expect(readSessionId(`sid=${'*'.repeat(43)}`)).toBeNull();
  });
});
