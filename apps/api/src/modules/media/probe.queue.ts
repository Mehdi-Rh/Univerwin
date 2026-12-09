import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import { orUnavailable, VALKEY } from '../../shared/valkey/valkey.provider.js';

export const PROBE_QUEUE = 'video.probe';

export interface ProbeJob {
  videoId: string;
}

// BullMQ refuses ':' in custom ids, so 06b's `probe:<videoId>` is written `probe-<videoId>`.
export function probeJobId(videoId: string): string {
  return `probe-${videoId}`;
}

const logger = new Logger('ProbeQueue');

// API side of the probe job: the handler writes the row, then enqueues (R-JB-01).
@Injectable()
export class ProbeQueue implements OnApplicationShutdown {
  readonly queue: Queue<ProbeJob>;

  constructor(@Inject(VALKEY) valkey: Redis) {
    this.queue = new Queue<ProbeJob>(PROBE_QUEUE, { connection: valkey });
    this.queue.on('error', (error) => logger.warn(error.message));
  }

  // Same job id while one is waiting or running, so a double upload-complete adds one job.
  async enqueue(videoId: string): Promise<void> {
    await orUnavailable(
      this.queue.add(
        PROBE_QUEUE,
        { videoId },
        {
          jobId: probeJobId(videoId),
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
