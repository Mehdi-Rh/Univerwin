import { Module } from '@nestjs/common';
import { CourseStatsController } from './course-stats.controller.js';
import { CourseStatsService } from './course-stats.service.js';

// Read-only reporting: reads every module's tables directly (05-architecture).
@Module({
  controllers: [CourseStatsController],
  providers: [CourseStatsService],
})
export class StatsModule {}
