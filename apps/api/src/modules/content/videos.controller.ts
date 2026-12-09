import { Body, Controller, Delete, HttpCode, Param, Patch, Put } from '@nestjs/common';
import {
  zAdminDeleteVideoPath,
  zAdminReorderVideosBody,
  zAdminReorderVideosPath,
  zAdminUpdateVideoBody,
  zAdminUpdateVideoPath,
} from '@univerwin/contracts/zod';
import type { z } from 'zod';
import { ZodPipe } from '../../shared/validation/zod.pipe.js';
import { Permission } from '../auth/access.decorators.js';
import { VideosService, type AdminVideo } from './videos.service.js';

type ChapterPath = z.infer<typeof zAdminReorderVideosPath>;
type VideoPath = z.infer<typeof zAdminUpdateVideoPath>;
type VideoOrderBody = z.infer<typeof zAdminReorderVideosBody>;
type TitleBody = z.infer<typeof zAdminUpdateVideoBody>;

@Controller('admin/v1')
export class VideosController {
  constructor(private readonly videos: VideosService) {}

  @Permission('write', 'Content')
  @Put('chapters/:chapterId/video-order')
  @HttpCode(204)
  reorder(
    @Param(new ZodPipe(zAdminReorderVideosPath)) path: ChapterPath,
    @Body(new ZodPipe(zAdminReorderVideosBody)) body: VideoOrderBody,
  ): Promise<void> {
    return this.videos.reorder(path.chapterId, body.videoIds);
  }

  @Permission('write', 'Content')
  @Patch('videos/:videoId')
  rename(
    @Param(new ZodPipe(zAdminUpdateVideoPath)) path: VideoPath,
    @Body(new ZodPipe(zAdminUpdateVideoBody)) body: TitleBody,
  ): Promise<AdminVideo> {
    return this.videos.rename(path.videoId, body.title);
  }

  @Permission('write', 'Content')
  @Delete('videos/:videoId')
  @HttpCode(204)
  remove(@Param(new ZodPipe(zAdminDeleteVideoPath)) path: VideoPath): Promise<void> {
    return this.videos.remove(path.videoId);
  }
}
