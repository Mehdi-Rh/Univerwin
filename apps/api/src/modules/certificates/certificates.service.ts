import { Inject, Injectable } from '@nestjs/common';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { CertificateQueue } from './certificate.queue.js';
import { isEnrollmentEligible } from './certificates.queries.js';

@Injectable()
export class CertificatesService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly queue: CertificateQueue,
  ) {}

  /** Call after the transaction that may complete the course has committed; the job checks again. */
  async checkAndEnqueue(enrollmentId: string): Promise<void> {
    if (await isEnrollmentEligible(this.db, enrollmentId)) await this.queue.enqueue(enrollmentId);
  }
}
