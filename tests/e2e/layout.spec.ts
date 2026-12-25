import {
  expectWithoutScrolling,
  SMALL_PHONE,
} from '@joewdavies/minigame-kit/playwright';
import { expect, type Page } from '@playwright/test';
import { ANSWER, guess, input, openGame, test, WRONG } from './helpers';

// DESIGN.md: on a 360x640 screen, play needs the clues and the input without
// scrolling, and the end needs the result and Share. German is the longest.
const NAMES = {
  en: [...WRONG.slice(0, 5), ANSWER],
  de: ['Fidschi', 'Island', 'Nepal', 'Papua-Neuguinea', 'Bahamas', 'Irland'],
};

for (const [language, names] of Object.entries(NAMES)) {
  test(`${language}: everything needed fits a small phone`, async ({
    page,
  }) => {
    await page.setViewportSize(SMALL_PHONE);
    await page.addInitScript(
      (value) => localStorage.setItem('trainle-lang', value),
      language,
    );
    await page.goto('./');
    // Named in the player's language, so find it by role alone.
    const input = page.getByRole('combobox');
    const map = page.getByTestId('map');
    await expectWithoutScrolling(page, map, input);

    for (const [i, name] of names.entries()) {
      // The last wrong guess leaves the map at its fullest.
      if (i === 5) await expectWithoutScrolling(page, map, input);
      await input.fill(name);
      await input.press('Enter');
      await expect(page.locator('.guess-row')).toHaveCount(i + 1);
    }

    const result = page.locator('section[aria-label]');
    await result.waitFor();
    await expectWithoutScrolling(
      page,
      result.getByRole('heading', { level: 2 }).first(),
      result.getByRole('button').first(),
    );
  });
}

/** Sums the layout shifts from now on, as Google's CLS does. */
const watchShifts = (page: Page) =>
  page.evaluate(() => {
    const seen = window as unknown as { shift: number };
    seen.shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const { value, hadRecentInput } = entry as PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        };
        if (!hadRecentInput) seen.shift += value;
      }
    }).observe({ type: 'layout-shift' });
  });

const shifted = (page: Page) =>
  page.evaluate(() => (window as unknown as { shift: number }).shift);

test('the result does not count as a layout shift', async ({ page }) => {
  await openGame(page);
  await guess(page, WRONG[0]!);
  await input(page).fill(ANSWER);
  await input(page).press('Escape');
  await watchShifts(page);
  await page.getByRole('button', { name: 'Guess', exact: true }).click();
  await page.getByRole('region', { name: 'Game result' }).waitFor();
  // Past the next frame, when a shift would be reported.
  await page.waitForTimeout(300);
  expect(await shifted(page)).toBeLessThan(0.1);
});
