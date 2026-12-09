import { join } from 'node:path';
import { GenericContainer, type StartedTestContainer } from 'testcontainers';
import { inject } from 'vitest';
import type { RunFfprobe } from '../src/modules/media/ffprobe.js';

export interface TestFfprobe {
  run: RunFfprobe;
  // The URL of every call, to check which host the worker used.
  urls: string[];
  stop: () => Promise<unknown>;
}

// ffprobe in a container that shares the test MinIO's network, so the worker's signed URLs work as is.
export async function startFfprobe(): Promise<TestFfprobe> {
  const image = await GenericContainer.fromDockerfile(join(import.meta.dirname, 'ffprobe')).build(
    'univerwin-test-ffprobe',
    { deleteOnExit: false },
  );
  const container: StartedTestContainer = await image
    .withNetworkMode(`container:${inject('minioContainerId')}`)
    .withCommand(['sleep', 'infinity'])
    .start();
  const urls: string[] = [];
  const run: RunFfprobe = async (args) => {
    urls.push(args.at(-1) ?? '');
    const result = await container.exec(['ffprobe', ...args]);
    if (result.exitCode !== 0)
      throw new Error(`ffprobe exited ${result.exitCode}: ${result.stderr}`);
    return result.stdout;
  };
  return { run, urls, stop: () => container.stop() };
}
