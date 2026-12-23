// Screenshots of every screen and state, on fixed days.
import { expect, test, type Page } from '@playwright/test';
import {
  hideToasts,
  prepare,
  settle,
  shot,
} from '@joewdavies/minigame-kit/playwright';

const DAY = '2027-01-17T12:00:00+01:00';
const ANSWER = 'Ireland';
const CHRISTMAS = '2026-12-10T12:00:00+01:00';
const WRONG = ['Fiji', 'Iceland', 'Nepal', 'Cuba', 'Malta', 'Cyprus'];

const HISTORY = [
  ['2027-01-14', 'FR', 'France', 'won', 3],
  ['2027-01-15', 'BR', 'Brazil', 'lost', 6],
  ['2027-01-16', 'JP', 'Japan', 'won', 2],
].map(([date, countryCode, countryName, result, guessCount], i) => ({
  date,
  countryCode,
  countryName,
  result,
  guessCount,
  guesses: Array(guessCount as number).fill('Chad'),
  finishedAt: 1_700_000_000_000 + i,
}));

type Setup = { day?: string; history?: boolean };

async function open(page: Page, theme: 'light' | 'dark', setup: Setup = {}) {
  await prepare(page, { day: setup.day ?? DAY, theme });
  if (setup.history) {
    await page.addInitScript(
      (items) => localStorage.setItem('trainleHistory.v1', items),
      JSON.stringify({ v: 1, items: HISTORY }),
    );
  }
  await page.goto('./');
  await page.getByTestId('map').waitFor();
}

const made = new WeakMap<Page, number>();

/** The popup when a round ends, after the confetti on a win. */
const endDialog = (page: Page) =>
  page.getByRole('dialog', { name: /^(You won!|Game over)$/ });

async function closeEnd(page: Page) {
  await page.getByRole('button', { name: 'See result' }).click();
  await expect(endDialog(page)).toHaveCount(0);
}

async function guess(page: Page, name: string) {
  const count = (made.get(page) ?? 0) + 1;
  made.set(page, count);
  const input = page.getByRole('combobox', { name: 'Country' });
  await input.fill(name);
  await input.press('Escape');
  await page.getByRole('button', { name: 'Guess', exact: true }).click();
  await expect(page.locator('.guess-row')).toHaveCount(count);
  await settle(page);
}

for (const theme of ['light', 'dark'] as const) {
  test.describe(theme, () => {
    test('first load and header menus', async ({ page }) => {
      await open(page, theme);
      await settle(page);
      await shot(page, `${theme}-load`);
      await page.getByRole('button', { name: 'Change language' }).click();
      await settle(page);
      await shot(page, `${theme}-language`);
    });

    test('help', async ({ page }) => {
      await open(page, theme);
      await page.getByRole('button', { name: 'Help & About' }).click();
      await settle(page);
      await shot(page, `${theme}-help`);
    });

    test('empty stats', async ({ page }) => {
      await open(page, theme);
      await page.getByRole('button', { name: 'Open stats' }).click();
      await settle(page);
      await shot(page, `${theme}-stats-empty`);
    });

    test('stats with history', async ({ page }) => {
      await open(page, theme, { history: true });
      await page.getByRole('button', { name: 'Open stats' }).click();
      await settle(page);
      await shot(page, `${theme}-stats`);
    });

    test('suggestions and mid-game', async ({ page }) => {
      await open(page, theme);
      await page.getByRole('combobox', { name: 'Country' }).fill('ger');
      await settle(page);
      await shot(page, `${theme}-suggestions`);
      await guess(page, WRONG[0]!);
      await guess(page, WRONG[1]!);
      await shot(page, `${theme}-playing`);
    });

    test('toasts', async ({ page }) => {
      await open(page, theme);
      await guess(page, WRONG[0]!);
      await page.getByRole('combobox', { name: 'Country' }).fill(WRONG[0]!);
      await page.getByRole('combobox', { name: 'Country' }).press('Escape');
      await page.getByRole('button', { name: 'Guess', exact: true }).click();
      await page.getByText('Already guessed').waitFor();
      await settle(page);
      // What the screen shows: the toast sits at its bottom.
      await shot(page, `${theme}-toast`, { fullPage: false });
    });

    test('win and share', async ({ page }) => {
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'share', { value: undefined });
        Object.defineProperty(navigator, 'clipboard', {
          value: { writeText: () => Promise.reject(new Error('no')) },
        });
      });
      await open(page, theme);
      await guess(page, WRONG[0]!);
      await guess(page, ANSWER);
      await endDialog(page).waitFor();
      await settle(page);
      await shot(page, `${theme}-popup`, { fullPage: false });
      await closeEnd(page);
      await settle(page);
      await shot(page, `${theme}-won`);
      await page.getByRole('button', { name: 'Share result' }).click();
      await settle(page);
      await shot(page, `${theme}-share-fallback`);
    });

    test('loss', async ({ page }) => {
      await open(page, theme);
      for (const name of WRONG) await guess(page, name);
      await closeEnd(page);
      await settle(page);
      await hideToasts(page);
      await shot(page, `${theme}-lost`);
    });

    test('christmas', async ({ page }) => {
      await open(page, theme, { day: CHRISTMAS });
      await settle(page);
      await shot(page, `${theme}-christmas`);
    });
  });
}
