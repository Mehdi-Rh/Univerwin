import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import {
  zAdminCompleteVideoUploadPath,
  zAdminCreateCoverUploadBody,
  zAdminCreateCoverUploadPath,
  zAdminCreateVideoBody,
  zAdminCreateVideoPath,
  zAdminCreateVideoUploadPath,
  zAdminGetVideoPreviewPath,
} from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission } from '../auth/access.decorators.js';
import type { AdminVideo } from '../content/content.queries.js';
import {
  MediaService,
  type CoverUpload,
  type CreatedVideo,
  type SignedMedia,
  type UploadTarget,
} from './media.service.js';

type ChapterPath = z.infer<typeof zAdminCreateVideoPath>;
type VideoPath = z.infer<typeof zAdminCreateVideoUploadPath>;
type CoursePath = z.infer<typeof zAdminCreateCoverUploadPath>;
type TitleBody = z.infer<typeof zAdminCreateVideoBody>;
type CoverBody = z.infer<typeof zAdminCreateCoverUploadBody>;

@Controller('admin/v1')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Permission('write', 'Content')
  @Post('chapters/:chapterId/videos')
  createVideo(
    @Param(new ZodPipe(zAdminCreateVideoPath)) path: ChapterPath,
    @Body(new ZodPipe(zAdminCreateVideoBody)) body: TitleBody,
  ): Promise<CreatedVideo> {
    return this.media.createVideo(path.chapterId, body.title);
  }

  @Permission('write', 'Content')
  @Post('videos/:videoId/upload-url')
  replaceVideoUpload(
    @Param(new ZodPipe(zAdminCreateVideoUploadPath)) path: VideoPath,
  ): Promise<UploadTarget> {
    return this.media.replaceVideoUpload(path.videoId);
  }

  @Permission('write', 'Content')
  @Post('videos/:videoId/upload-complete')
  completeVideoUpload(
    @Param(new ZodPipe(zAdminCompleteVideoUploadPath)) path: VideoPath,
  ): Promise<AdminVideo> {
    return this.media.completeVideoUpload(path.videoId);
  }

  @Permission('read', 'Content')
  @Get('videos/:videoId/preview')
  previewVideo(
    @Param(new ZodPipe(zAdminGetVideoPreviewPath)) path: VideoPath,
  ): Promise<SignedMedia> {
    return this.media.previewVideo(path.videoId);
  }

  @Permission('write', 'Content')
  @Post('courses/:courseId/cover-upload')
  createCoverUpload(
    @Param(new ZodPipe(zAdminCreateCoverUploadPath)) path: CoursePath,
    @Body(new ZodPipe(zAdminCreateCoverUploadBody)) body: CoverBody,
  ): Promise<CoverUpload> {
    return this.media.createCoverUpload(path.courseId, body.contentType);
  }
}
