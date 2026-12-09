import { Module } from '@nestjs/common';
import { CertificatesModule } from '../certificates/certificates.module.js';
import { CatalogController } from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';
import { CoursesController } from './courses.controller.js';
import { CoursesService } from './courses.service.js';
import { EnrollmentsController } from './enrollments.controller.js';
import { EnrollmentsService } from './enrollments.service.js';

@Module({
  imports: [CertificatesModule],
  controllers: [CatalogController, CoursesController, EnrollmentsController],
  providers: [CatalogService, CoursesService, EnrollmentsService],
})
export class LearningModule {}
