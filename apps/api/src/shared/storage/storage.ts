import { GetObjectCommand, HeadObjectCommand, NotFound, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Inject, Injectable, type OnApplicationShutdown, type Provider } from '@nestjs/common';

export const STORAGE_CONFIG = Symbol('STORAGE_CONFIG');

export interface StorageConfig {
  internalEndpoint: string;
  publicEndpoint: string;
  region: string;
  bucket: string;
  accessKey: string;
  secretKey: string;
}

// R-ED-05: signed read URLs live 15 minutes.
const READ_URL_SECONDS = 15 * 60;

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

export const storageConfigProvider: Provider = {
  provide: STORAGE_CONFIG,
  useFactory: (): StorageConfig => ({
    internalEndpoint: env('S3_INTERNAL_ENDPOINT'),
    publicEndpoint: env('S3_PUBLIC_ENDPOINT'),
    region: env('S3_REGION'),
    bucket: env('S3_BUCKET'),
    accessKey: env('S3_ACCESS_KEY'),
    secretKey: env('S3_SECRET_KEY'),
  }),
};

function client(config: StorageConfig, endpoint: string): S3Client {
  return new S3Client({
    endpoint,
    region: config.region,
    forcePathStyle: true,
    credentials: { accessKeyId: config.accessKey, secretAccessKey: config.secretKey },
  });
}

// MinIO through two hosts: the API calls the internal one, browser URLs are signed for the public one.
@Injectable()
export class Storage implements OnApplicationShutdown {
  private readonly internal: S3Client;
  private readonly public: S3Client;

  constructor(@Inject(STORAGE_CONFIG) private readonly config: StorageConfig) {
    this.internal = client(config, config.internalEndpoint);
    this.public = client(config, config.publicEndpoint);
  }

  async exists(key: string): Promise<boolean> {
    try {
      await this.internal.send(new HeadObjectCommand({ Bucket: this.config.bucket, Key: key }));
      return true;
    } catch (error) {
      if (error instanceof NotFound) return false;
      throw error;
    }
  }

  readUrl(key: string): Promise<string> {
    const command = new GetObjectCommand({ Bucket: this.config.bucket, Key: key });
    return getSignedUrl(this.public, command, { expiresIn: READ_URL_SECONDS });
  }

  onApplicationShutdown(): void {
    this.internal.destroy();
    this.public.destroy();
  }
}
