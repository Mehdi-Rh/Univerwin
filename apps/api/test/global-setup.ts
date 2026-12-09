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
  }
}

const MINIO_USER = 'univerwin-test';
const MINIO_PASSWORD = 'univerwin-test-secret';

// The same MinIO build as compose.yaml, with an empty private bucket.
async function startMinio(): Promise<{ config: StorageConfig; stop: () => Promise<unknown> }> {
  const container: StartedTestContainer = await new GenericContainer(
    'cgr.dev/chainguard/minio:latest',
  )
    .withCommand(['server', '/data'])
    .withEnvironment({ MINIO_ROOT_USER: MINIO_USER, MINIO_ROOT_PASSWORD: MINIO_PASSWORD })
    .withExposedPorts(9000)
    .withWaitStrategy(Wait.forHttp('/minio/health/live', 9000))
    .start();
  const endpoint = `http://${container.getHost()}:${container.getMappedPort(9000)}`;
  const config: StorageConfig = {
    internalEndpoint: endpoint,
    publicEndpoint: endpoint,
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
  return { config, stop: () => container.stop() };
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
  return async () => {
    await Promise.all([postgres.stop(), valkey.stop(), minio.stop()]);
  };
}
