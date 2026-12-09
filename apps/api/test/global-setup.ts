import { createServer } from 'node:net';
import { CreateBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { GenericContainer, Wait, type StartedTestContainer } from 'testcontainers';
import type { TestProject } from 'vitest/node';
import type { StorageConfig } from '../src/shared/storage/storage.js';
import { startTestDb } from './db.js';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
    valkeyUrl: string;
    storage: StorageConfig;
    minioContainerId: string;
  }
}

const MINIO_USER = 'univerwin-test';
const MINIO_PASSWORD = 'univerwin-test-secret';

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer().listen(0, () => {
      const address = server.address();
      server.close(() =>
        typeof address === 'object' && address
          ? resolve(address.port)
          : reject(new Error('no port')),
      );
    });
  });
}

// The same MinIO build as compose.yaml, with an empty private bucket. It listens on the same port
// inside and outside, so a container sharing its network (the media test's ffprobe) uses the same URLs.
// Two host names reach it: 127.0.0.1 plays the internal endpoint, localhost the public one.
async function startMinio(): Promise<{
  config: StorageConfig;
  container: StartedTestContainer;
}> {
  const port = await freePort();
  const container = await new GenericContainer('cgr.dev/chainguard/minio:latest')
    .withCommand(['server', '/data', '--address', `:${port}`])
    .withEnvironment({ MINIO_ROOT_USER: MINIO_USER, MINIO_ROOT_PASSWORD: MINIO_PASSWORD })
    .withExposedPorts({ container: port, host: port })
    .withWaitStrategy(Wait.forHttp('/minio/health/live', port))
    .start();
  const endpoint = `http://127.0.0.1:${port}`;
  const config: StorageConfig = {
    internalEndpoint: endpoint,
    publicEndpoint: `http://localhost:${port}`,
    region: 'us-east-1',
    bucket: 'univerwin-test',
    accessKey: MINIO_USER,
    secretKey: MINIO_PASSWORD,
  };
  const s3 = new S3Client({
    endpoint,
    region: config.region,
    forcePathStyle: true,
    credentials: { accessKeyId: MINIO_USER, secretAccessKey: MINIO_PASSWORD },
  });
  await s3.send(new CreateBucketCommand({ Bucket: config.bucket }));
  s3.destroy();
  return { config, container };
}

// One Postgres, one Valkey and one MinIO per test run (R-TS-03); every test file creates its own data.
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const [postgres, valkey, minio] = await Promise.all([
    startTestDb(),
    new GenericContainer('valkey/valkey:8-alpine').withExposedPorts(6379).start(),
    startMinio(),
  ]);
  project.provide('databaseUrl', postgres.url);
  project.provide('valkeyUrl', `redis://${valkey.getHost()}:${valkey.getMappedPort(6379)}`);
  project.provide('storage', minio.config);
  project.provide('minioContainerId', minio.container.getId());
  return async () => {
    await Promise.all([postgres.stop(), valkey.stop(), minio.container.stop()]);
  };
}
