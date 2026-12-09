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
