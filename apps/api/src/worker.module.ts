import { Module } from '@nestjs/common';
import { CertificateProcessor } from './modules/certificates/certificate.processor.js';
import { CertificateWorker } from './modules/certificates/certificate.worker.js';
import { ffprobeProvider } from './modules/media/ffprobe.js';
import { ProbeProcessor } from './modules/media/probe.processor.js';
import { ProbeWorker } from './modules/media/probe.worker.js';
import { SharedModule } from './shared/shared.module.js';

// The worker process (R-ST-02): same code as the API, only the job processors.
@Module({
  imports: [SharedModule],
  providers: [
    ffprobeProvider,
    ProbeProcessor,
    ProbeWorker,
    CertificateProcessor,
    CertificateWorker,
  ],
})
export class WorkerModule {}
