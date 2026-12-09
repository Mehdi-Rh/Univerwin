import { Inject, Injectable } from '@nestjs/common';
import type { zLearnerEnrollment } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { Clock } from '../../shared/clock.js';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { newId } from '../../shared/db/uuid.js';
import { AppError } from '../../shared/errors/app-error.js';
import { liveCourses } from '../../shared/live/live-content.js';
import { enrollmentRefusal } from './policies.js';

export type Enrollment = z.infer<typeof zLearnerEnrollment>;

@Injectable()
export class EnrollmentsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly clock: Clock,
  ) {}

  // FR-LRN-3: the unique (user, course) constraint makes a second call a no-op that answers the same body.
  async enroll(userId: string, courseId: string): Promise<Enrollment> {
    const course = await liveCourses(this.db)
      .select(['status', 'deletedAt'])
      .where('id', '=', courseId)
      .executeTakeFirst();
    const refusal = enrollmentRefusal(course);
    if (refusal === 'course_not_found') throw new AppError(refusal, 404);
    if (refusal === 'course_not_published') throw new AppError(refusal, 409);

    await this.db
      .insertInto('enrollments')
      .values({ id: newId(), userId, courseId, lastActivityAt: this.clock.now() })
      .onConflict((oc) => oc.columns(['userId', 'courseId']).doNothing())
      .execute();
    const enrollment = await this.db
      .selectFrom('enrollments')
      .select('createdAt')
      .where('userId', '=', userId)
      .where('courseId', '=', courseId)
      .executeTakeFirstOrThrow();
    return { courseId, enrolledAt: enrollment.createdAt.toISOString() };
  }
}
