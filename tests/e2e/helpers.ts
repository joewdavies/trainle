import { readFileSync } from 'node:fs';
import { expect, test as base, type Page } from '@playwright/test';
import { countryForPuzzle } from '../../src/lib/schedule';
import type { GuessCountry, IndexEntry } from '../../src/lib/types';

const json = (file: string) =>
  JSON.parse(readFileSync(`public/data/${file}`, 'utf8'));

const index = json('index.json').countries as IndexEntry[];
const countries = json('all-countries.json') as GuessCountry[];

/** A fixed day, so the answer is known: puzzle #42. */
export const PUZZLE = 42;
export const DAY = new Date(2027, 0, 17, 12, 0, 0);
export const ANSWER = countries.find(
  (c) => c.iso3 === countryForPuzzle(index, PUZZLE),
)!;

/** Countries that are never today's answer. */
export const WRONG = ['FJI', 'ISL', 'NPL', 'PNG', 'BHS', 'MLT', 'CYP']
  .filter((iso3) => iso3 !== ANSWER.iso3)
  .map((iso3) => countries.find((c) => c.iso3 === iso3)!.en);

/** Any uncaught error in the page fails the test. */
export const test = base.extend<{ page: Page }>({
  page: async ({ page }, use) => {
    const errors: Error[] = [];
    page.on('pageerror', (error) => errors.push(error));
    await page.clock.setFixedTime(DAY);
    // Record what would be shared or copied.
    await page.addInitScript(() => {
      const record = async (text: string) => {
        (window as unknown as { shared: string }).shared = text;
      };
      Object.defineProperty(navigator, 'share', {
        value: (data: { text: string }) => record(data.text),
      });
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: record },
      });
    });
    await use(page);
    expect(errors).toEqual([]);
  },
});

export const shared = (page: Page) =>
  page.evaluate(() => (window as unknown as { shared?: string }).shared);

export async function openGame(page: Page): Promise<void> {
  await page.goto('./');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByTestId('map')).toBeVisible();
}

export async function guess(page: Page, name: string): Promise<void> {
  const input = page.getByRole('combobox', { name: 'Country' });
  await input.fill(name);
  await input.press('Enter');
}

export const rows = (page: Page) =>
  page.getByRole('list', { name: 'Guesses' }).locator('li.row');

export const layers = (page: Page) => page.getByTestId('map');
