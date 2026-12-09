import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { inject } from 'vitest';

// Puts a small object in the run's MinIO bucket, as if the browser had uploaded it.
export async function putObject(key: string): Promise<void> {
  const config = inject('storage');
  const s3 = new S3Client({
    endpoint: config.internalEndpoint,
    region: config.region,
    forcePathStyle: true,
    credentials: { accessKeyId: config.accessKey, secretAccessKey: config.secretKey },
  });
  await s3.send(new PutObjectCommand({ Bucket: config.bucket, Key: key, Body: 'test' }));
  s3.destroy();
}
