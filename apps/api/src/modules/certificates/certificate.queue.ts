import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import { orUnavailable, VALKEY } from '../../shared/valkey/valkey.provider.js';

export const CERTIFICATE_QUEUE = 'certificate.issue';

export interface CertificateJob {
  enrollmentId: string;
}

// BullMQ refuses ':' in custom ids, so 05-architecture's `cert:<enrolmentId>` is written `cert-<enrolmentId>`.
export function certificateJobId(enrollmentId: string): string {
  return `cert-${enrollmentId}`;
}

const logger = new Logger('CertificateQueue');

// API side of the certificate job: the caller commits its write, then enqueues (R-JB-01).
@Injectable()
export class CertificateQueue implements OnApplicationShutdown {
  readonly queue: Queue<CertificateJob>;

  constructor(@Inject(VALKEY) valkey: Redis) {
    this.queue = new Queue<CertificateJob>(CERTIFICATE_QUEUE, { connection: valkey });
    this.queue.on('error', (error) => logger.warn(error.message));
  }

  // Same job id while one is waiting or running, so duplicate triggers collapse into one job.
  async enqueue(enrollmentId: string): Promise<void> {
    await orUnavailable(
      this.queue.add(
        CERTIFICATE_QUEUE,
        { enrollmentId },
        {
          jobId: certificateJobId(enrollmentId),
          attempts: 3,
          backoff: { type: 'exponential', delay: 5_000 },
          removeOnComplete: true,
          removeOnFail: true,
        },
      ),
    );
  }

  async onApplicationShutdown(): Promise<void> {
    await this.queue.close();
  }
}
