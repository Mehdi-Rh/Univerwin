import type { INestApplicationContext } from '@nestjs/common';

// Closing the app (instead of Nest re-raising the signal) runs shutdown hooks and lets the process exit with code 0.
export function closeOnSignals(app: INestApplicationContext): void {
  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => void app.close());
  }
}
