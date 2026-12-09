import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { problemCode } from './problem-messages';
import { putFile, secondsLeft } from './useUpload';

class FakeXhr {
  static last: FakeXhr;
  upload: { onprogress: ((event: { loaded: number }) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  status = 0;
  request = { method: '', url: '', headers: {} as Record<string, string>, body: null as unknown };

  constructor() {
    FakeXhr.last = this;
  }
  open(method: string, url: string) {
    Object.assign(this.request, { method, url });
  }
  setRequestHeader(name: string, value: string) {
    this.request.headers[name] = value;
  }
  send(body: unknown) {
    this.request.body = body;
  }
}

const file = new File([new Uint8Array(10)], 'clip.mp4', { type: 'video/mp4' });
const request = {
  url: 'http://localhost:9000/bucket/videos/v1/u1.mp4',
  file,
  contentType: 'video/mp4',
};

describe('putFile', () => {
  beforeEach(() => vi.stubGlobal('XMLHttpRequest', FakeXhr));
  afterEach(() => vi.unstubAllGlobals());

  it('PUTs the file to the presigned URL with its content type and reports progress', async () => {
    const progress: number[] = [];
    const done = putFile(request, (loaded) => progress.push(loaded));
    const xhr = FakeXhr.last;
    expect(xhr.request).toEqual({
      method: 'PUT',
      url: request.url,
      headers: { 'Content-Type': 'video/mp4' },
      body: file,
    });
    xhr.upload.onprogress?.({ loaded: 4 });
    xhr.upload.onprogress?.({ loaded: 10 });
    xhr.status = 200;
    xhr.onload?.();
    await expect(done).resolves.toBeUndefined();
    expect(progress).toEqual([4, 10]);
  });

  it('rejects with upload_missing when storage refuses the file', async () => {
    const done = putFile(request, () => undefined);
    FakeXhr.last.status = 403;
    FakeXhr.last.onload?.();
    const error = await done.catch((e: unknown) => e);
    expect(problemCode(error)).toBe('upload_missing');
  });

  it.each(['onerror', 'onabort'] as const)('rejects as a network error on %s', async (event) => {
    const done = putFile(request, () => undefined);
    FakeXhr.last[event]?.();
    const error = await done.catch((e: unknown) => e);
    expect(problemCode(error)).toBe('network_error');
  });
});

describe('secondsLeft', () => {
  it.each([
    { loaded: 0, total: 100, elapsed: 5000, expected: null },
    { loaded: 50, total: 100, elapsed: 500, expected: null },
    { loaded: 50, total: 100, elapsed: 10_000, expected: 10 },
    { loaded: 186, total: 300, elapsed: 93_000, expected: 57 },
    { loaded: 100, total: 100, elapsed: 3000, expected: 0 },
  ])('$loaded / $total after $elapsed ms → $expected', ({ loaded, total, elapsed, expected }) => {
    expect(secondsLeft(loaded, total, elapsed)).toBe(expected);
  });
});
