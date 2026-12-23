import { expect, test as base, type Page } from '@playwright/test';

/** A fixed day, so the answer is known: puzzle #42. */
export const DAY = new Date(2027, 0, 17, 12, 0, 0);
export const DAY_KEY = '2027-01-17';
export const ANSWER = 'Ireland';

/** Countries that are never that day's answer. */
export const WRONG = [
  'Fiji',
  'Iceland',
  'Nepal',
  'Papua New Guinea',
  'Bahamas',
  'Malta',
  'Cyprus',
];

/** Any uncaught error in the page fails the test. */
export const test = base.extend<{ page: Page }>({
  page: async ({ page }, use) => {
    const errors: Error[] = [];
    page.on('pageerror', (error) => errors.push(error));
    await page.clock.setFixedTime(DAY);
    // The site's list of games is not here; the kit then uses its own.
    await page.route('**/games.json', (route) =>
      route.fulfill({ json: { games: [] } }),
    );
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

export const input = (page: Page) =>
  page.getByRole('combobox', { name: 'Country' });

export async function openGame(page: Page): Promise<void> {
  await page.addLocatorHandler(endDialog(page), () =>
    page.getByRole('button', { name: 'See result' }).click(),
  );
  await page.goto('./');
  await expect(page.getByTestId('map')).toBeVisible();
}

export async function submit(page: Page, name: string): Promise<void> {
  await input(page).fill(name);
  await input(page).press('Escape');
  await page.getByRole('button', { name: 'Guess', exact: true }).click();
}

// Counted here: a row shows for a frame before its reveal replaces it, so the
// rows on screen cannot say how many guesses were made.
const made = new WeakMap<Page, number>();

/** A valid guess, waiting out the proximity reveal. */
export async function guess(page: Page, name: string): Promise<void> {
  const count = (made.get(page) ?? 0) + 1;
  made.set(page, count);
  await submit(page, name);
  await expect(rows(page)).toHaveCount(count);
}

export const rows = (page: Page) => page.locator('.guess-row');
export const map = (page: Page) => page.getByTestId('map');
/** Around the map: which clues it shows. */
export const railMap = (page: Page) => page.locator('.rail-map');

/** The popup when a round ends. It has a test of its own. */
export const endDialog = (page: Page) =>
  page.getByRole('dialog', { name: /^(You won!|Game over)/ });
