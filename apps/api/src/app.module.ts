import { Module } from '@nestjs/common';
import { AssessmentModule } from './modules/assessment/assessment.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CertificatesModule } from './modules/certificates/certificates.module.js';
import { ContentModule } from './modules/content/content.module.js';
import { LearningModule } from './modules/learning/learning.module.js';
import { MediaModule } from './modules/media/media.module.js';
import { StatsModule } from './modules/stats/stats.module.js';
import { SharedModule } from './shared/shared.module.js';

@Module({
  imports: [
    SharedModule,
    AuthModule,
    ContentModule,
    MediaModule,
    CertificatesModule,
    LearningModule,
    AssessmentModule,
    StatsModule,
  ],
})
export class AppModule {}
