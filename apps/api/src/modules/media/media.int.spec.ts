import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type TestAgent from 'supertest/lib/agent.js';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createTestApp, loginAs, type TestApp } from '../../../test/app.js';
import { expectContract } from '../../../test/contract.js';
import { factories, type Factories } from '../../../test/factories.js';
import { startFfprobe, type TestFfprobe } from '../../../test/ffprobe.js';
import { expectProblem } from '../../../test/problem.js';
import { Storage } from '../../shared/storage/storage.js';
import { ProbeProcessor } from './probe.processor.js';
import { probeJobId, ProbeQueue } from './probe.queue.js';

const missingId = '0193a000-0000-7000-8000-00000000dead';
const clipPath = join(import.meta.dirname, '../../../../../seed/media/clip-30s.mp4');

describe('media uploads and probe job', () => {
  let t: TestApp;
  let f: Factories;
  let admin: TestAgent;
  let ffprobe: TestFfprobe;
  let processor: ProbeProcessor;
  let storage: Storage;
  let clip: Buffer;

  beforeAll(async () => {
    [t, ffprobe, clip] = await Promise.all([createTestApp(), startFfprobe(), readFile(clipPath)]);
    f = factories(t.db);
    admin = (await loginAs(t, 'admin')).agent;
    storage = t.app.get(Storage);
    processor = new ProbeProcessor(t.db, storage, ffprobe.run);
  }, 180_000);

  afterAll(async () => {
    await Promise.all([t.close(), ffprobe.stop()]);
  });

  const newChapter = async () => f.chapter((await f.course({ status: 'draft' })).id);
  const createVideo = async (title = 'Intro') => {
    const res = await admin
      .post(`/admin/v1/chapters/${(await newChapter()).id}/videos`)
      .send({ title });
    expect(res.status).toBe(201);
    return expectContract(res, 'adminCreateVideo');
  };
  // What the browser does with the presigned URL (R-MD-01).
  const put = (url: string, body: Buffer | string, contentType = 'video/mp4') =>
    fetch(url, {
      method: 'PUT',
      body: typeof body === 'string' ? body : new Uint8Array(body),
      headers: { 'Content-Type': contentType },
    });
  const complete = (videoId: string) => admin.post(`/admin/v1/videos/${videoId}/upload-complete`);
  const row = (videoId: string) =>
    t.db.selectFrom('videos').selectAll().where('id', '=', videoId).executeTakeFirstOrThrow();
  const uploaded = async (body: Buffer | string = clip) => {
    const created = await createVideo();
    expect((await put(created.uploadUrl, body)).status).toBe(200);
    expectContract(await complete(created.video.id), 'adminCompleteVideoUpload');
    return created.video.id;
  };
  const waitingJobs = async (videoId: string) =>
    (await t.app.get(ProbeQueue).queue.getJobs(['waiting', 'delayed', 'active'])).filter(
      (job) => job.data.videoId === videoId,
    );

  it('uploads a video straight to storage, then the job reads its duration', async () => {
    const created = await createVideo();
    expect(created.video).toMatchObject({ status: 'uploading', durationSeconds: null });
    expect((await put(created.uploadUrl, clip)).status).toBe(200);

    const completed = expectContract(await complete(created.video.id), 'adminCompleteVideoUpload');
    expect(completed.status).toBe('processing');
    expect(await t.app.get(ProbeQueue).queue.getJob(probeJobId(created.video.id))).toBeDefined();

    await processor.run(created.video.id);
    const video = await row(created.video.id);
    expect(video.status).toBe('ready');
    expect(video.durationSeconds).toBeCloseTo(30, 0);
    expect(video.sizeBytes).toBe(clip.length);
    expect(video.failureReason).toBeNull();

    const preview = await admin.get(`/admin/v1/videos/${created.video.id}/preview`);
    const media = expectContract(preview, 'adminGetVideoPreview');
    expect((await fetch(media.url)).status).toBe(200);
  });

  it('signs browser URLs for the public host and probes through the internal one', async () => {
    const { internalEndpoint, publicEndpoint } = inject('storage');
    expect(new URL(internalEndpoint).host).not.toBe(new URL(publicEndpoint).host);
    const created = await createVideo();
    expect(new URL(created.uploadUrl).host).toBe(new URL(publicEndpoint).host);
    expect((await put(created.uploadUrl, clip)).status).toBe(200);
    expectContract(await complete(created.video.id), 'adminCompleteVideoUpload');
    await processor.run(created.video.id);
    expect(new URL(ffprobe.urls.at(-1) ?? '').host).toBe(new URL(internalEndpoint).host);
    const preview = await admin.get(`/admin/v1/videos/${created.video.id}/preview`);
    expect(new URL(expectContract(preview, 'adminGetVideoPreview').url).host).toBe(
      new URL(publicEndpoint).host,
    );
  });

  describe('create video', () => {
    it('refuses a title over 200 characters', async () => {
      const res = await admin
        .post(`/admin/v1/chapters/${(await newChapter()).id}/videos`)
        .send({ title: 'x'.repeat(201) });
      expectProblem(res, 'validation_failed');
    });

    it('answers chapter_not_found for an unknown chapter', async () => {
      const res = await admin.post(`/admin/v1/chapters/${missingId}/videos`).send({ title: 'A' });
      expectProblem(res, 'chapter_not_found');
    });

    it('appends after the last video and stops at 50 videos per chapter', async () => {
      const chapter = await newChapter();
      for (let i = 0; i < 49; i++) await f.video(chapter.id);
      const last = await admin.post(`/admin/v1/chapters/${chapter.id}/videos`).send({ title: 'L' });
      const video = expectContract(last, 'adminCreateVideo').video;
      expect((await row(video.id)).position).toBe(49);
      const over = await admin.post(`/admin/v1/chapters/${chapter.id}/videos`).send({ title: 'O' });
      expectProblem(over, 'limit_reached');
    });

    it('signs the upload for MP4 only: storage refuses another content type', async () => {
      const created = await createVideo();
      expect((await put(created.uploadUrl, clip, 'image/png')).status).toBe(403);
      expect((await put(created.uploadUrl, clip)).status).toBe(200);
    });
  });

  describe('upload-complete', () => {
    it('enqueues one job when called twice', async () => {
      const created = await createVideo();
      expect((await put(created.uploadUrl, clip)).status).toBe(200);
      const first = expectContract(await complete(created.video.id), 'adminCompleteVideoUpload');
      const second = expectContract(await complete(created.video.id), 'adminCompleteVideoUpload');
      expect([first.status, second.status]).toEqual(['processing', 'processing']);
      const jobs = await waitingJobs(created.video.id);
      expect(jobs.map((job) => job.id)).toEqual([probeJobId(created.video.id)]);
    });

    it('answers upload_missing when nothing was uploaded', async () => {
      const created = await createVideo();
      expectProblem(await complete(created.video.id), 'upload_missing');
      expect((await row(created.video.id)).status).toBe('uploading');
    });

    it('returns a ready video unchanged without a new job', async () => {
      const video = (await f.courseTree()).chapters[0]?.videos[0];
      const res = expectContract(await complete(video?.id ?? ''), 'adminCompleteVideoUpload');
      expect(res.status).toBe('ready');
      expect(await waitingJobs(video?.id ?? '')).toEqual([]);
    });

    it('answers video_not_found for a deleted video', async () => {
      const video = (await f.courseTree()).chapters[0]?.videos[0];
      await admin.delete(`/admin/v1/videos/${video?.id}`).expect(204);
      expectProblem(await complete(video?.id ?? ''), 'video_not_found');
    });
  });

  describe('probe job', () => {
    it('fails a file that is not a video, with a reason, and removes the object', async () => {
      const videoId = await uploaded('just some text, not a video');
      const key = (await row(videoId)).storageKey ?? '';
      await processor.run(videoId);
      const video = await row(videoId);
      expect(video.status).toBe('failed');
      expect(video.failureReason).toBe('The file is not a readable video.');
      expect(await storage.exists(key)).toBe(false);
    });

    it('leaves the same row when run twice (ready)', async () => {
      const videoId = await uploaded();
      await processor.run(videoId);
      const once = await row(videoId);
      await processor.run(videoId);
      expect(await row(videoId)).toEqual(once);
      expect(once.status).toBe('ready');
    });

    it('leaves the same row when run twice (failed)', async () => {
      const videoId = await uploaded('not a video');
      await processor.run(videoId);
      const once = await row(videoId);
      await processor.run(videoId);
      expect(await row(videoId)).toEqual(once);
      expect(once.status).toBe('failed');
    });
  });

  describe('upload-url (re-upload)', () => {
    it('answers video_not_replaceable for a ready video', async () => {
      const video = (await f.courseTree()).chapters[0]?.videos[0];
      expectProblem(
        await admin.post(`/admin/v1/videos/${video?.id}/upload-url`),
        'video_not_replaceable',
      );
    });

    it('gives a failed video a new key and takes it back to uploading', async () => {
      const videoId = await uploaded('not a video');
      await processor.run(videoId);
      const failedKey = (await row(videoId)).storageKey;
      const res = await admin.post(`/admin/v1/videos/${videoId}/upload-url`);
      const target = expectContract(res, 'adminCreateVideoUpload');
      const video = await row(videoId);
      expect(video).toMatchObject({ status: 'uploading', failureReason: null });
      expect(video.storageKey).not.toBe(failedKey);
      expect((await put(target.uploadUrl, clip)).status).toBe(200);
      expectContract(await complete(videoId), 'adminCompleteVideoUpload');
      await processor.run(videoId);
      expect((await row(videoId)).status).toBe('ready');
    });

    it('gives an interrupted upload a new key, so "Renvoyer le fichier" works', async () => {
      const created = await createVideo();
      const firstKey = (await row(created.video.id)).storageKey;
      const res = await admin.post(`/admin/v1/videos/${created.video.id}/upload-url`);
      const target = expectContract(res, 'adminCreateVideoUpload');
      const video = await row(created.video.id);
      expect(video.status).toBe('uploading');
      expect(video.storageKey).not.toBe(firstKey);
      expect((await put(target.uploadUrl, clip)).status).toBe(200);
      expectContract(await complete(created.video.id), 'adminCompleteVideoUpload');
      await processor.run(created.video.id);
      expect((await row(created.video.id)).status).toBe('ready');
    });

    it('answers video_not_replaceable for a processing video', async () => {
      const created = await createVideo();
      expect((await put(created.uploadUrl, clip)).status).toBe(200);
      expectContract(await complete(created.video.id), 'adminCompleteVideoUpload');
      expect((await row(created.video.id)).status).toBe('processing');
      expectProblem(
        await admin.post(`/admin/v1/videos/${created.video.id}/upload-url`),
        'video_not_replaceable',
      );
    });

    it('answers video_not_found for an unknown video', async () => {
      expectProblem(
        await admin.post(`/admin/v1/videos/${missingId}/upload-url`),
        'video_not_found',
      );
    });

    it('answers validation_failed for a malformed id', async () => {
      expectProblem(
        await admin.post('/admin/v1/videos/not-a-uuid/upload-url'),
        'validation_failed',
      );
    });
  });

  describe('preview', () => {
    it('answers video_not_ready while the video is not ready', async () => {
      const created = await createVideo();
      expectProblem(
        await admin.get(`/admin/v1/videos/${created.video.id}/preview`),
        'video_not_ready',
      );
    });

    it('answers validation_failed for a malformed id', async () => {
      expectProblem(await admin.get('/admin/v1/videos/123/preview'), 'validation_failed');
    });
  });

  describe('cover upload', () => {
    it('gives a key under the course prefix that the course can then save', async () => {
      const course = await f.course();
      const res = await admin
        .post(`/admin/v1/courses/${course.id}/cover-upload`)
        .send({ contentType: 'image/png' });
      const upload = expectContract(res, 'adminCreateCoverUpload');
      expect(upload.key).toMatch(new RegExp(`^courses/${course.id}/cover/.+\\.png$`));
      expect((await put(upload.uploadUrl, 'png bytes', 'image/png')).status).toBe(200);
      const saved = await admin
        .patch(`/admin/v1/courses/${course.id}`)
        .send({ coverKey: upload.key });
      expect(expectContract(saved, 'adminUpdateCourse').coverUrl).not.toBeNull();
    });

    it('refuses a content type that is not an image', async () => {
      const res = await admin
        .post(`/admin/v1/courses/${(await f.course()).id}/cover-upload`)
        .send({ contentType: 'video/mp4' });
      expectProblem(res, 'validation_failed');
    });

    it('answers course_not_found for an unknown course', async () => {
      const res = await admin
        .post(`/admin/v1/courses/${missingId}/cover-upload`)
        .send({ contentType: 'image/jpeg' });
      expectProblem(res, 'course_not_found');
    });
  });
});
