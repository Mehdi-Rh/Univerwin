import { Module } from '@nestjs/common';
import { CertificatesModule } from '../certificates/certificates.module.js';
import { AttemptsController } from './attempts.controller.js';
import { AttemptsService } from './attempts.service.js';
import { QuizController } from './quiz.controller.js';
import { QuizService } from './quiz.service.js';

@Module({
  imports: [CertificatesModule],
  controllers: [QuizController, AttemptsController],
  providers: [QuizService, AttemptsService],
})
export class AssessmentModule {}
