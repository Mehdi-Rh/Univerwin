import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  NotFound,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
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

// R-ED-05: signed read URLs live 15 minutes; upload URLs as long.
export const READ_URL_SECONDS = 15 * 60;
export const UPLOAD_URL_SECONDS = 15 * 60;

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

  // Object size in bytes, or null when there is no object.
  async size(key: string): Promise<number | null> {
    try {
      const head = await this.internal.send(
        new HeadObjectCommand({ Bucket: this.config.bucket, Key: key }),
      );
      return head.ContentLength ?? 0;
    } catch (error) {
      if (error instanceof NotFound) return null;
      throw error;
    }
  }

  async exists(key: string): Promise<boolean> {
    return (await this.size(key)) !== null;
  }

  readUrl(key: string, seconds = READ_URL_SECONDS): Promise<string> {
    const command = new GetObjectCommand({ Bucket: this.config.bucket, Key: key });
    return getSignedUrl(this.public, command, { expiresIn: seconds });
  }

  // For the worker's ffprobe, which reaches MinIO through the internal host (05 deep review #5).
  internalReadUrl(key: string): Promise<string> {
    const command = new GetObjectCommand({ Bucket: this.config.bucket, Key: key });
    return getSignedUrl(this.internal, command, { expiresIn: READ_URL_SECONDS });
  }

  // The browser must send this exact Content-Type: it is part of the signature (A-10).
  uploadUrl(key: string, contentType: string): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.config.bucket,
      Key: key,
      ContentType: contentType,
    });
    return getSignedUrl(this.public, command, {
      expiresIn: UPLOAD_URL_SECONDS,
      signableHeaders: new Set(['content-type']),
    });
  }

  // Server-side upload for the seed only; the browser always uses uploadUrl (R-MD-01).
  async put(key: string, body: Uint8Array, contentType: string): Promise<void> {
    await this.internal.send(
      new PutObjectCommand({
        Bucket: this.config.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
  }

  async remove(key: string): Promise<void> {
    await this.internal.send(new DeleteObjectCommand({ Bucket: this.config.bucket, Key: key }));
  }

  onApplicationShutdown(): void {
    this.internal.destroy();
    this.public.destroy();
  }
}
