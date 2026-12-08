import { Module, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';

@Module({})
export class WorkerModule implements OnApplicationBootstrap, OnApplicationShutdown {
  // Keeps the process up until it is stopped; remove once BullMQ processors hold it open.
  private idleTimer: NodeJS.Timeout | undefined;

  onApplicationBootstrap(): void {
    this.idleTimer = setInterval(() => undefined, 60_000);
  }

  onApplicationShutdown(): void {
    clearInterval(this.idleTimer);
  }
}
