import { Module } from '@nestjs/common';
import { CourseStatsController } from './course-stats.controller.js';
import { CourseStatsService } from './course-stats.service.js';
import { LearnersController } from './learners.controller.js';
import { LearnersService } from './learners.service.js';

// Read-only reporting: reads every module's tables directly (05-architecture).
@Module({
  controllers: [CourseStatsController, LearnersController],
  providers: [CourseStatsService, LearnersService],
})
export class StatsModule {}
