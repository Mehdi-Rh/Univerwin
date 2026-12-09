import { Module } from '@nestjs/common';
import { CertificateQueue } from './certificate.queue.js';
import { CertificatesController } from './certificates.controller.js';
import { CertificatesService } from './certificates.service.js';

@Module({
  controllers: [CertificatesController],
  providers: [CertificatesService, CertificateQueue],
  exports: [CertificatesService],
})
export class CertificatesModule {}
