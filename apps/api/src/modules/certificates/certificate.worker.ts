import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { Worker } from 'bullmq';
import { CERTIFICATE_QUEUE, type CertificateJob } from './certificate.queue.js';
import { CertificateProcessor } from './certificate.processor.js';

const logger = new Logger('CertificateWorker');

// Consumes `certificate.issue` in the worker process; BullMQ needs its own connection that never gives up.
@Injectable()
export class CertificateWorker implements OnApplicationBootstrap, OnApplicationShutdown {
  private worker: Worker<CertificateJob> | undefined;

  constructor(private readonly processor: CertificateProcessor) {}

  onApplicationBootstrap(): void {
    const url = process.env.VALKEY_URL;
    if (!url) throw new Error('VALKEY_URL is not set');
    this.worker = new Worker<CertificateJob>(
      CERTIFICATE_QUEUE,
      (job) => this.processor.run(job.data.enrollmentId),
      { connection: { url, maxRetriesPerRequest: null } },
    );
    this.worker.on('error', (error) => logger.warn(error.message));
  }

  // Forced: a job cut short stalls and BullMQ runs it again, which is safe (R-JB-02).
  async onApplicationShutdown(): Promise<void> {
    await this.worker?.close(true);
  }
}
