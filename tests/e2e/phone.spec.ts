import { expect } from '@playwright/test';
import { ANSWER, DAY, guess, openGame, rows, test, WRONG } from './helpers';

test('focus moves to the result, and the keyboard closes on phones', async ({
  page,
  isMobile,
}) => {
  await openGame(page);
  const input = page.getByRole('combobox');
  await guess(page, WRONG[0]!);
  if (isMobile) await expect(input).not.toBeFocused();
  else await expect(input).toBeFocused();
  await guess(page, ANSWER.en);
  await expect(page.getByRole('heading', { name: /You won/ })).toBeFocused();
});

test('How to play opens on its Play button', async ({ page }) => {
  await page.goto('./');
  await expect(
    page.getByRole('button', { name: 'Play', exact: true }),
  ).toBeFocused();
});

test('a saved game with unknown countries starts afresh', async ({ page }) => {
  const key = `trainle:daily:${DAY.getFullYear()}-01-${DAY.getDate()}`;
  await page.addInitScript(
    ([name, iso3]) =>
      localStorage.setItem(
        name!,
        JSON.stringify({ iso3, guesses: ['ZZZ'], status: 'playing' }),
      ),
    [key, ANSWER.iso3],
  );
  await openGame(page);
  await expect(rows(page)).toHaveCount(0);
});

test.describe('on the smallest common phone', () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test('nothing overflows sideways and Guess is reachable', async ({
    page,
  }) => {
    await openGame(page);
    const overflow = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
    expect(await overflow()).toBeLessThanOrEqual(0);
    await expect(
      page.getByRole('button', { name: 'Guess', exact: true }),
    ).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: 'cambiar a español' }).click();
    const input = page.getByRole('combobox', { name: 'País' });
    await input.fill('Emiratos Árabes Unidos');
    await input.press('Enter');
    await expect(page.locator('li.row')).toHaveCount(1);
    expect(await overflow()).toBeLessThanOrEqual(0);
  });
});

test('the console stays clean', async ({ page }) => {
  const messages: string[] = [];
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) {
      messages.push(message.text());
    }
  });
  await openGame(page);
  await guess(page, WRONG[0]!);
  // Chromium reports unused preloads a few seconds after load.
  await page.waitForTimeout(4000);
  expect(messages).toEqual([]);
});
