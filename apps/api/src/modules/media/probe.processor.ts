import { Inject, Injectable } from '@nestjs/common';
import { DB } from '../../shared/db/db.provider.js';
import type { Database } from '../../shared/db/db.js';
import { Storage } from '../../shared/storage/storage.js';
import { FFPROBE, parseProbe, probeArgs, type Probe, type RunFfprobe } from './ffprobe.js';
import { MAX_VIDEO_BYTES, probeVerdict } from './policies.js';

// The `video.probe` job (R-MD-03): size, then ffprobe, then `ready` or `failed`.
@Injectable()
export class ProbeProcessor {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly storage: Storage,
    @Inject(FFPROBE) private readonly ffprobe: RunFfprobe,
  ) {}

  // R-JB-02: only a `processing` video is touched, so a second run leaves the row as the first one did.
  async run(videoId: string): Promise<void> {
    const video = await this.db
      .selectFrom('videos')
      .select(['status', 'storageKey'])
      .where('id', '=', videoId)
      .executeTakeFirst();
    if (video?.status !== 'processing' || !video.storageKey) return;
    const key = video.storageKey;
    const sizeBytes = await this.storage.size(key);
    const probe = sizeBytes !== null && sizeBytes <= MAX_VIDEO_BYTES ? await this.probe(key) : null;
    const verdict = probeVerdict(sizeBytes, probe);
    if (verdict.status === 'failed' && sizeBytes !== null) await this.storage.remove(key);
    await this.db
      .updateTable('videos')
      .set(verdict)
      .where('id', '=', videoId)
      .where('status', '=', 'processing')
      // A re-upload in between has a new key; this result is not about that file.
      .where('storageKey', '=', key)
      .execute();
  }

  private async probe(key: string): Promise<Probe | null> {
    try {
      return parseProbe(await this.ffprobe(probeArgs(await this.storage.internalReadUrl(key))));
    } catch {
      return null;
    }
  }
}
