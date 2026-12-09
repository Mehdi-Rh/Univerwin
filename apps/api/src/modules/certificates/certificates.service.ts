import { Inject, Injectable } from '@nestjs/common';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { AppError } from '../../shared/errors/app-error.js';
import { normalizeCertificateCode } from './certificate-code.js';
import { CertificateQueue } from './certificate.queue.js';
import { isEnrollmentEligible } from './certificates.queries.js';

export interface CertificateCheck {
  holderName: string;
  courseTitle: string;
  issuedAt: Date;
}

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

  // NFR-EDU-3: name, course and date only; never the email or any id.
  async check(code: string): Promise<CertificateCheck> {
    const certificate = await this.db
      .selectFrom('certificates')
      .innerJoin('enrollments', 'enrollments.id', 'certificates.enrollmentId')
      .innerJoin('users', 'users.id', 'enrollments.userId')
      .innerJoin('courses', 'courses.id', 'enrollments.courseId')
      .select(['users.name as holderName', 'courses.title as courseTitle', 'certificates.issuedAt'])
      .where('certificates.code', '=', normalizeCertificateCode(code))
      .executeTakeFirst();
    if (!certificate) throw new AppError('certificate_not_found', 404);
    return certificate;
  }
}
