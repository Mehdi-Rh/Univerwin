import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { Worker } from 'bullmq';
import { PROBE_QUEUE, type ProbeJob } from './probe.queue.js';
import { ProbeProcessor } from './probe.processor.js';

const logger = new Logger('ProbeWorker');

// Consumes `video.probe` in the worker process; BullMQ needs its own connection that never gives up.
@Injectable()
export class ProbeWorker implements OnApplicationBootstrap, OnApplicationShutdown {
  private worker: Worker<ProbeJob> | undefined;

  constructor(private readonly processor: ProbeProcessor) {}

  onApplicationBootstrap(): void {
    const url = process.env.VALKEY_URL;
    if (!url) throw new Error('VALKEY_URL is not set');
    this.worker = new Worker<ProbeJob>(PROBE_QUEUE, (job) => this.processor.run(job.data.videoId), {
      connection: { url, maxRetriesPerRequest: null },
    });
    this.worker.on('error', (error) => logger.warn(error.message));
  }

  // Forced: a job cut short stalls and BullMQ runs it again, which is safe (R-JB-02).
  async onApplicationShutdown(): Promise<void> {
    await this.worker?.close(true);
  }
}
