import { Module } from '@nestjs/common';
import { CertificateQueue } from './certificate.queue.js';
import { CertificatesService } from './certificates.service.js';

@Module({
  providers: [CertificatesService, CertificateQueue],
  exports: [CertificatesService],
})
export class CertificatesModule {}
