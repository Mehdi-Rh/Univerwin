import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { RunFfprobe } from '../modules/media/ffprobe.js';
import { CertificateProcessor } from '../modules/certificates/certificate.processor.js';
import { ProbeProcessor } from '../modules/media/probe.processor.js';
import type { Database } from '../shared/db/db.js';
import type { Storage } from '../shared/storage/storage.js';
import { insertCourses, insertUsers, videoUploads } from './content.js';
import { insertJourneys } from './journeys.js';
import { SEED_USERS } from './story.js';

export interface SeedDeps {
  db: Database;
  storage: Storage;
  ffprobe: RunFfprobe;
  mediaDir: string;
  now: Date;
}

const DAY_MS = 24 * 60 * 60 * 1000;

// FR-OPS-2: loads the demo story once; a second run finds the admin and changes nothing.
export async function seed(deps: SeedDeps): Promise<'seeded' | 'skipped'> {
  if (await isSeeded(deps.db)) return 'skipped';
  const uploads = videoUploads();
  for (const upload of uploads.values()) {
    const body = await readFile(join(deps.mediaDir, upload.clip));
    await deps.storage.put(upload.storageKey, body, 'video/mp4');
  }
  const enrollments = await deps.db.transaction().execute(async (trx) => {
    const users = await insertUsers(trx);
    const probe = new ProbeProcessor(trx, deps.storage, deps.ffprobe);
    const content = await insertCourses(
      trx,
      uploads,
      probe,
      new Date(deps.now.getTime() - 20 * DAY_MS),
    );
    return insertJourneys(trx, { users, ...content }, deps.now);
  });
  // The real certificate job decides who gets one, at the time of their last activity.
  for (const enrollment of enrollments) {
    await new CertificateProcessor(deps.db, { now: () => enrollment.lastActivityAt }).run(
      enrollment.id,
    );
  }
  return 'seeded';
}

async function isSeeded(db: Database): Promise<boolean> {
  const admin = SEED_USERS.find((u) => u.role === 'admin')?.email ?? '';
  const row = await db
    .selectFrom('users')
    .select('id')
    .where((eb) => eb(eb.fn('lower', ['email']), '=', admin))
    .executeTakeFirst();
  return row !== undefined;
}
