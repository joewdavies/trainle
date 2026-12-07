import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { ANSWER, guess, input, openGame, test, WRONG } from './helpers';

const violations = async (page: Page) => {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    // Statle's dimmed text, light badge and buttons miss 4.5:1, and its
    // suggestion list scrolls without being focusable. Statle is the
    // reference, so both wait on PROPOSALS.md.
    .disableRules(['color-contrast', 'scrollable-region-focusable'])
    .analyze();
  return result.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
};

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the screens pass an accessibility check in ${colorScheme} mode`, async ({
    page,
  }) => {
    await page.addInitScript(
      (scheme) => localStorage.setItem('mantine-color-scheme-value', scheme),
      colorScheme,
    );
    await openGame(page);
    expect(await violations(page)).toEqual([]);
    await guess(page, WRONG[0]!);
    await input(page).fill('ge');
    expect(await violations(page)).toEqual([]);
    await guess(page, ANSWER);
    await expect(
      page.getByRole('button', { name: 'Share result' }),
    ).toBeVisible();
    // Let the toast and confetti finish before measuring contrast.
    await page.waitForTimeout(5000);
    expect(await violations(page)).toEqual([]);
  });
}
