import { Module } from '@nestjs/common';
import { CertificatesModule } from '../certificates/certificates.module.js';
import { CatalogController } from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';
import { CoursesController } from './courses.controller.js';
import { CoursesService } from './courses.service.js';
import { EnrollmentsController } from './enrollments.controller.js';
import { EnrollmentsService } from './enrollments.service.js';
import { PlaybackController } from './playback.controller.js';
import { PlaybackService } from './playback.service.js';
import { ProgressController } from './progress.controller.js';
import { ProgressService } from './progress.service.js';

/**
 * The learning module: everything a learner does with a course.
 * Catalogue, course page, enrolment, "my courses", video playback and progress reports.
 * It uses CertificatesModule to ask for a certificate when a course is finished.
 * Quizzes are not here: see the assessment module.
 */
@Module({
  imports: [CertificatesModule],
  controllers: [
    CatalogController,
    CoursesController,
    EnrollmentsController,
    PlaybackController,
    ProgressController,
  ],
  providers: [CatalogService, CoursesService, EnrollmentsService, PlaybackService, ProgressService],
})
export class LearningModule {}
