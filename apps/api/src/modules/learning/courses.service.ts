import { Inject, Injectable } from '@nestjs/common';
import type { zLearnerCourseOutline } from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { AppError } from '../../shared/errors/app-error.js';
import { liveCourses } from '../../shared/live/live-content.js';
import { Storage } from '../../shared/storage/storage.js';
import { buildChapters, EMPTY_CONTENT, summarize } from './courses.outline.js';
import { loadContent, myEnrollments } from './courses.queries.js';
import { isEnrolled, isVisible } from './policies.js';

export type CourseOutline = z.infer<typeof zLearnerCourseOutline>;

@Injectable()
export class CoursesService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly storage: Storage,
  ) {}

  // FR-LRN-2: the outline is visible before enrolling (A-21); progress fields need an enrolment.
  async get(userId: string, courseId: string): Promise<CourseOutline> {
    const course = await liveCourses(this.db)
      .select(['id', 'title', 'description', 'coverKey', 'status', 'deletedAt'])
      .where('id', '=', courseId)
      .executeTakeFirst();
    const [enrollment] = await myEnrollments(this.db, userId, [courseId]);
    if (!course || !isVisible(course, enrollment)) throw new AppError('course_not_found', 404);

    const content = (await loadContent(this.db, [courseId], userId)).get(courseId);
    const chapters = buildChapters(content ?? EMPTY_CONTENT);
    const enrolled = isEnrolled(enrollment);
    const summary = summarize(chapters, enrolled);
    return {
      id: course.id,
      title: course.title,
      description: course.description,
      coverUrl: course.coverKey ? await this.storage.readUrl(course.coverKey) : null,
      status: course.status,
      enrolled,
      ...summary,
      certificateCode: enrollment?.certificateCode ?? null,
      chapters,
    };
  }
}
