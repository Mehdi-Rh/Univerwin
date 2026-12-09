import { Module } from '@nestjs/common';
import { ChaptersController } from './chapters.controller.js';
import { ChaptersService } from './chapters.service.js';
import { CoursesController } from './courses.controller.js';
import { CoursesService } from './courses.service.js';
import { QuestionsController } from './questions.controller.js';
import { QuestionsService } from './questions.service.js';
import { QuizzesController } from './quizzes.controller.js';
import { QuizzesService } from './quizzes.service.js';
import { VideosController } from './videos.controller.js';
import { VideosService } from './videos.service.js';

@Module({
  controllers: [
    CoursesController,
    ChaptersController,
    VideosController,
    QuizzesController,
    QuestionsController,
  ],
  providers: [CoursesService, ChaptersService, VideosService, QuizzesService, QuestionsService],
})
export class ContentModule {}
