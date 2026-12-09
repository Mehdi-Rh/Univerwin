import { Inject, Injectable } from '@nestjs/common';
import { Clock } from '../../shared/clock.js';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { newId } from '../../shared/db/uuid.js';
import { newCertificateCode } from './certificate-code.js';
import { isEnrollmentEligible } from './certificates.queries.js';

// The `certificate.issue` job (FR-LRN-12): re-check, then issue at most one certificate.
@Injectable()
export class CertificateProcessor {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clock: Clock,
  ) {}

  // R-JB-02: the unique enrolment and the "only when NULL" update make a second run change nothing.
  async run(enrollmentId: string): Promise<void> {
    await this.db.transaction().execute(async (trx) => {
      const enrollment = await trx
        .selectFrom('enrollments')
        .select('id')
        .where('id', '=', enrollmentId)
        .forUpdate()
        .executeTakeFirst();
      if (!enrollment || !(await isEnrollmentEligible(trx, enrollmentId))) return;
      const now = this.clock.now();
      await trx
        .insertInto('certificates')
        .values({ id: newId(), enrollmentId, code: newCertificateCode(), issuedAt: now })
        .onConflict((oc) => oc.column('enrollmentId').doNothing())
        .execute();
      await trx
        .updateTable('enrollments')
        .set({ completedAt: now })
        .where('id', '=', enrollmentId)
        .where('completedAt', 'is', null)
        .execute();
    });
  }
}
