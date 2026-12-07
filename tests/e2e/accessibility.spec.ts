import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { ANSWER, guess, openGame, test, WRONG } from './helpers';

const violations = async (page: Page) => {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
    .analyze();
  return result.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
};

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} mode`, () => {
    test.use({ colorScheme });

    test('has no accessibility violations', async ({ page }) => {
      await page.goto('./');
      await expect(page.getByRole('dialog')).toBeVisible();
      expect(await violations(page)).toEqual([]);

      await page.getByRole('button', { name: 'Play', exact: true }).click();
      await guess(page, WRONG[0]!);
      await page.getByRole('combobox').fill('ge');
      expect(await violations(page)).toEqual([]);

      await guess(page, ANSWER.en);
      await expect(page.getByTestId('answer')).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });
  });
}

test('the statistics and about dialogs pass too', async ({ page }) => {
  await openGame(page);
  for (const name of ['Statistics', 'About']) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(page.getByRole('dialog', { name })).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await page.keyboard.press('Escape');
  }
});
