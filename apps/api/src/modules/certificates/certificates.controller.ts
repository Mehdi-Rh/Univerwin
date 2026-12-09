import { Controller, Get, Param } from '@nestjs/common';
import { zPublicGetCertificatePath } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Public } from '../auth/access.decorators.js';
import { CertificatesService, type CertificateCheck } from './certificates.service.js';

type CodePath = z.infer<typeof zPublicGetCertificatePath>;

@Controller('v1/certificates')
export class CertificatesController {
  constructor(private readonly certificates: CertificatesService) {}

  @Public()
  @Get(':code')
  check(@Param(new ZodPipe(zPublicGetCertificatePath)) path: CodePath): Promise<CertificateCheck> {
    return this.certificates.check(path.code);
  }
}
