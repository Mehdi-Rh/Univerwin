import { Module } from '@nestjs/common';
import { MediaController } from './media.controller.js';
import { MediaService } from './media.service.js';
import { ProbeQueue } from './probe.queue.js';

@Module({
  controllers: [MediaController],
  providers: [MediaService, ProbeQueue],
})
export class MediaModule {}
