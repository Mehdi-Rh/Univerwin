import { readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';

// Spike from 05-architecture "Risk to verify first"; task 34's learner journey replaces it.
const mediaDir = fileURLToPath(new URL('../../../seed/media/', import.meta.url));
const clips = readdirSync(mediaDir).filter((name) => name.endsWith('.mp4'));

test('seed media has clips to play', () => {
  expect(clips.length).toBeGreaterThan(0);
});

for (const clip of clips) {
  test(`plays the H.264 clip ${clip}`, async ({ page }) => {
    await page.goto(pathToFileURL(`${mediaDir}${clip}`).href);
    const video = page.locator('video');
    await video.evaluate(async (element: HTMLVideoElement) => {
      element.muted = true;
      await element.play();
    });
    await expect
      .poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime))
      .toBeGreaterThan(1);
    expect(await video.evaluate((element: HTMLVideoElement) => element.videoWidth)).toBeGreaterThan(
      0,
    );
  });
}
