import { expect } from '@playwright/test';
import {
  ANSWER,
  guess,
  layers,
  openGame,
  PUZZLE,
  rows,
  shared,
  test,
  WRONG,
} from './helpers';

test('the first visit shows How to play, later visits do not', async ({
  page,
}) => {
  await page.goto('./');
  const dialog = page.getByRole('dialog', { name: 'How to play' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(dialog).toBeHidden();

  await page.reload();
  await expect(page.getByTestId('map')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'How to play' }).click();
  await expect(dialog).toBeVisible();
});

test('winning in three gives the right share text', async ({ page }) => {
  await openGame(page);
  await guess(page, WRONG[0]!);
  await guess(page, WRONG[1]!);
  await guess(page, ANSWER.en);

  await expect(page.getByRole('heading', { name: /You won/ })).toBeVisible();
  await expect(page.getByTestId('answer')).toHaveText(ANSWER.en);
  await expect(rows(page)).toHaveCount(3);

  await page.getByRole('button', { name: 'Share result' }).click();
  await expect.poll(() => shared(page)).toBeTruthy();
  const text = (await shared(page))!;
  expect(text.split('\n')).toEqual([
    `Trainle #${PUZZLE} 🚆 3/6`,
    expect.stringMatching(/^(🟥|🟨){2}🟩$/u),
    'joewdavies.github.io/trainle',
  ]);
  expect(text).not.toContain(ANSWER.en);
});

test('six wrong guesses lose with X/6', async ({ page }) => {
  await openGame(page);
  for (const name of WRONG.slice(0, 6)) await guess(page, name);

  await expect(page.getByRole('heading', { name: 'Game over' })).toBeVisible();
  await expect(page.getByTestId('answer')).toHaveText(ANSWER.en);
  await page.getByRole('button', { name: 'Share result' }).click();
  await expect.poll(() => shared(page)).toContain(`#${PUZZLE} 🚆 X/6`);
});

test('each wrong guess adds the next layer', async ({ page }) => {
  await openGame(page);
  const order = ['rail', 'water', 'cities', 'capital', 'border', 'neighbours'];
  for (let i = 0; i < order.length; i++) {
    await expect(layers(page)).toHaveAttribute(
      'data-layers',
      order.slice(0, i + 1).join(' '),
    );
    await guess(page, WRONG[i]!);
  }
});

test('reloading mid-game resumes it', async ({ page }) => {
  await openGame(page);
  await guess(page, WRONG[0]!);
  await guess(page, WRONG[1]!);
  await page.reload();

  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).first()).toContainText(WRONG[0]!);
  await expect(layers(page)).toHaveAttribute(
    'data-layers',
    'rail water cities',
  );
});

test('a finished game shows its result again, counted once', async ({
  page,
}) => {
  await openGame(page);
  await guess(page, ANSWER.en);
  await page.reload();

  await expect(page.getByRole('heading', { name: /You won/ })).toBeVisible();
  await expect(page.getByRole('combobox')).toHaveCount(0);
  await page.getByRole('button', { name: 'Statistics' }).click();
  const dialog = page.getByRole('dialog', { name: 'Statistics' });
  await expect(dialog.locator('dd')).toHaveText(['1', '100', '1', '1']);
});

test('practice mode leaves the statistics and daily game alone', async ({
  page,
}) => {
  await openGame(page);
  await guess(page, WRONG[0]!);
  await page.getByRole('button', { name: 'Practice' }).click();
  await expect(rows(page)).toHaveCount(0);
  for (const name of WRONG.slice(0, 6)) await guess(page, name);
  // The practice answer might be one of the guesses, ending the round early.
  await expect(
    page.getByRole('button', { name: 'Play another' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Statistics' }).click();
  const dialog = page.getByRole('dialog', { name: 'Statistics' });
  await expect(dialog.locator('dd')).toHaveText(['0', '0', '0', '0']);
  await dialog.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: 'Play another' }).click();
  await expect(rows(page)).toHaveCount(0);
  await page.getByRole('button', { name: `Daily #${PUZZLE}` }).click();
  await expect(rows(page)).toHaveCount(1);
});

test('the autocomplete works by keyboard and rejects bad guesses', async ({
  page,
}) => {
  await openGame(page);
  const input = page.getByRole('combobox', { name: 'Country' });
  await input.pressSequentially('icel');
  await expect(page.getByRole('option', { name: 'Iceland' })).toBeVisible();
  await input.press('ArrowDown');
  await input.press('Enter');
  await expect(rows(page)).toContainText(['Iceland']);

  await guess(page, 'Iceland');
  await expect(page.getByRole('alert')).toHaveText('Already guessed');
  await guess(page, 'Narnia');
  await expect(page.getByRole('alert')).toHaveText('Country not found');
  await expect(rows(page)).toHaveCount(1);
});

test('tapping a suggestion then Guess works one-handed', async ({ page }) => {
  await openGame(page);
  await page.getByRole('combobox').fill('uk');
  await page.getByRole('option', { name: 'United Kingdom' }).click();
  await page.getByRole('button', { name: 'Guess', exact: true }).click();
  await expect(rows(page)).toHaveCount(1);
});

test('the language and theme choices are remembered', async ({ page }) => {
  await openGame(page);
  await page.getByRole('button', { name: 'cambiar a español' }).click();
  await page.getByRole('button', { name: 'Cambiar modo oscuro' }).click();
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'País' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('the map zooms and resets', async ({ page }) => {
  await openGame(page);
  const canvas = page.locator('canvas');
  // The drawing itself: a screenshot would include the buttons over the map.
  await expect
    .poll(() => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL().length))
    .toBeGreaterThan(5000);
  // Colour values differing from the first call. Browsers do not redraw bit for
  // bit: Chromium moves a canvas that is read back to software rendering, and
  // WebKit varies a few anti-aliased edges. So the baseline is taken after one
  // zoom and reset, and a little noise is allowed.
  const changed = () =>
    canvas.evaluate((c: HTMLCanvasElement) => {
      const store = window as unknown as { first?: Uint8ClampedArray };
      const now = c
        .getContext('2d')!
        .getImageData(0, 0, c.width, c.height).data;
      const first = (store.first ??= now);
      return now.reduce((n, value, i) => n + (value === first[i] ? 0 : 1), 0);
    });
  const zoomIn = page.getByRole('button', { name: 'Zoom in' });
  const reset = page.getByRole('button', { name: 'Reset view' });
  // Read twice to settle the rendering mode, then redraw through a reset.
  await changed();
  await changed();
  await zoomIn.click();
  await reset.click();
  await expect(reset).toBeHidden();
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );
  await canvas.evaluate(() => {
    delete (window as unknown as { first?: Uint8ClampedArray }).first;
  });
  expect(await changed()).toBe(0);
  await zoomIn.click();
  await expect.poll(changed).toBeGreaterThan(1000);
  await reset.click();
  await expect.poll(changed).toBeLessThan(100);
});

test('the guess controls fit on the first screen', async ({ page }) => {
  await openGame(page);
  const button = page.getByRole('button', { name: 'Guess', exact: true });
  await expect(button).toBeInViewport({ ratio: 1 });
  await expect(page.locator('li.empty').last()).toBeInViewport({ ratio: 1 });
});

test('a failed download can be retried', async ({ page }) => {
  await page.route('**/data/index.json', (route) => route.abort(), {
    times: 1,
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByTestId('map')).toBeVisible();
});
