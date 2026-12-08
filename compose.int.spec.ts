import { execFileSync } from 'node:child_process';
import { createHash, createHmac } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Own project name and ports, so the test never touches a stack a developer is running.
const project = 'univerwin-compose-test';
const webOrigin = 'http://localhost:18080';
const minioEndpoint = 'http://localhost:19000';
const minio = { user: 'compose-test', password: 'compose-test-secret', bucket: 'univerwin-media' };
const env = {
  ...process.env,
  WEB_PORT: '18080',
  MINIO_PORT: '19000',
  MINIO_CONSOLE_PORT: '19001',
  WEB_ORIGIN: webOrigin,
  S3_PUBLIC_ENDPOINT: minioEndpoint,
  S3_BUCKET: minio.bucket,
  MINIO_ROOT_USER: minio.user,
  MINIO_ROOT_PASSWORD: minio.password,
};

function compose(...args: string[]): string {
  return execFileSync('docker', ['compose', '-p', project, ...args], {
    env,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

interface ServiceState {
  Service: string;
  State: string;
  Health: string;
  ExitCode: number;
}

function serviceStates(): Map<string, ServiceState> {
  const lines = compose('ps', '--all', '--format', 'json').trim().split('\n');
  const states = lines.map((line) => JSON.parse(line) as ServiceState);
  return new Map(states.map((state) => [state.Service, state]));
}

const hmac = (key: string | Buffer, data: string): Buffer =>
  createHmac('sha256', key).update(data).digest();
const sha256 = (data: string): string => createHash('sha256').update(data).digest('hex');

// AWS SigV4 query-string presign, the same URL shape the API will hand to the browser (task 12).
function presignPut(objectUrl: URL, region = 'us-east-1', expiresSeconds = 300): string {
  const amzDate = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
  const day = amzDate.slice(0, 8);
  const scope = `${day}/${region}/s3/aws4_request`;
  const query = new URLSearchParams({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${minio.user}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expiresSeconds),
    'X-Amz-SignedHeaders': 'host',
  });
  query.sort();
  const canonicalQuery = query.toString().replace(/\+/g, '%20');
  const canonicalRequest = [
    'PUT',
    objectUrl.pathname,
    canonicalQuery,
    `host:${objectUrl.host}`,
    '',
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonicalRequest)].join('\n');
  const signingKey = ['s3', 'aws4_request'].reduce(
    (key, part) => hmac(key, part),
    hmac(hmac(`AWS4${minio.password}`, day), region),
  );
  const signature = hmac(signingKey, stringToSign).toString('hex');
  return `${objectUrl.origin}${objectUrl.pathname}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

describe('docker compose stack', () => {
  beforeAll(() => {
    compose('up', '--detach', '--build', '--wait');
  }, 900_000);

  afterAll(() => {
    compose('down', '--volumes');
  }, 120_000);

  it('runs long-lived services healthy and one-shot services to exit 0', () => {
    const states = serviceStates();
    for (const service of ['postgres', 'valkey', 'minio', 'api', 'web']) {
      expect(states.get(service), service).toMatchObject({ State: 'running', Health: 'healthy' });
    }
    expect(states.get('worker')).toMatchObject({ State: 'running' });
    for (const service of ['minio-init', 'migrate', 'seed']) {
      expect(states.get(service), service).toMatchObject({ State: 'exited', ExitCode: 0 });
    }
  });

  it('accepts a browser PUT to a URL presigned for the public MinIO host, from the web origin only', async () => {
    const url = presignPut(new URL(`${minioEndpoint}/${minio.bucket}/compose-test/clip.mp4`));

    const preflight = await fetch(url, {
      method: 'OPTIONS',
      headers: { Origin: webOrigin, 'Access-Control-Request-Method': 'PUT' },
    });
    expect(preflight.headers.get('access-control-allow-origin')).toBe(webOrigin);

    const put = await fetch(url, { method: 'PUT', headers: { Origin: webOrigin }, body: 'video' });
    expect(put.status).toBe(200);
    expect(put.headers.get('access-control-allow-origin')).toBe(webOrigin);

    const foreign = await fetch(url, {
      method: 'OPTIONS',
      headers: { Origin: 'http://evil.example', 'Access-Control-Request-Method': 'PUT' },
    });
    expect(foreign.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('keeps the bucket private', async () => {
    const res = await fetch(`${minioEndpoint}/${minio.bucket}/compose-test/clip.mp4`);
    expect(res.status).toBe(403);
  });

  it('ships ffprobe in the worker image', () => {
    expect(compose('exec', 'worker', 'ffprobe', '-version')).toContain('ffprobe version');
  });

  it('proxies /v1 and /admin/v1 to the API and serves the SPA elsewhere, on one origin', async () => {
    for (const path of ['/v1/compose-probe', '/admin/v1/compose-probe']) {
      const res = await fetch(`${webOrigin}${path}`);
      expect(res.status).toBe(404);
      expect(await res.json()).toMatchObject({ status: 404, code: 'route_not_found' });
    }
    const spa = await fetch(`${webOrigin}/admin/courses`);
    expect(spa.status).toBe(200);
    expect(await spa.text()).toContain('<div id="root"></div>');
  });
});
