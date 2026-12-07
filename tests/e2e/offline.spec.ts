import { expect } from '@playwright/test';
import { guess, openGame, rows, test, WRONG } from './helpers';

test("today's game works offline after one visit", async ({
  page,
  context,
}) => {
  await openGame(page);
  await guess(page, WRONG[0]!);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const cache = await caches.open('trainle-countries');
    while ((await cache.keys()).length === 0) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  });

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('map')).toBeVisible();
  await expect(rows(page)).toHaveCount(1);
});
