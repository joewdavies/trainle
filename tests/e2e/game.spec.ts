import { expect } from '@playwright/test';
import { MAP_FADE_MS } from '../../src/tokens';
import {
  ANSWER,
  DAY_KEY,
  endDialog,
  guess,
  input,
  map,
  openGame,
  railMap,
  rows,
  shared,
  submit,
  test,
  WRONG,
} from './helpers';

const result = (page: import('@playwright/test').Page) =>
  page.getByRole('region', { name: 'Game result' });

test("the header matches Statle's and nothing opens by itself", async ({
  page,
}) => {
  await openGame(page);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const buttons = page.locator('.trainle-navbar button');
  await expect(buttons).toHaveCount(4);
  expect(
    await buttons.evaluateAll((all) =>
      all.map((button) => button.getAttribute('aria-label')),
    ),
  ).toEqual(
    ['Help & About', 'Open stats', 'Change language', /colou?r scheme/i].map(
      (label) =>
        typeof label === 'string' ? label : expect.stringMatching(label),
    ),
  );
  await expect(page.locator('.trainle-navbar a')).toHaveCount(0);
});

test('winning in three gives the shared share text', async ({ page }) => {
  await openGame(page);
  await guess(page, WRONG[0]!);
  await guess(page, WRONG[1]!);
  await guess(page, ANSWER);

  await expect(result(page).getByRole('heading').first()).toHaveText(
    'You won!',
  );
  await expect(result(page)).toContainText(ANSWER);
  await expect(page.getByText('Factsheet')).toBeVisible();
  await expect(input(page)).toHaveCount(0);

  await page.getByRole('button', { name: 'Share result' }).click();
  await expect.poll(() => shared(page)).toBeTruthy();
  const lines = (await shared(page))!.split('\n');
  expect(lines).toHaveLength(7);
  expect(lines[0]).toMatch(/^Trainle #\d+ 3\/6 \(100%\)$/);
  expect(lines[1]).toBe('🔥 Current Win Streak: 1');
  expect(lines[6]).toBe('https://joewdavies.github.io/trainle');
  expect(lines.join('\n')).not.toContain(ANSWER);
});

test('a win is announced, not shown in a toast', async ({ page }) => {
  await openGame(page);
  await guess(page, ANSWER);
  await expect(page.getByTestId('announcer')).toContainText('You won!');
  await expect(page.getByRole('timer')).toHaveText(
    /^Next puzzle in \d\d:\d\d:\d\d$/,
  );
  await expect(page.locator('.mantine-Notification-root')).toHaveCount(0);

  // Reopening a finished game does not say it again.
  await page.reload();
  await expect(result(page).getByRole('heading').first()).toHaveText(
    'You won!',
  );
  await expect(page.getByTestId('announcer')).toHaveText('');
});

test('the keyboard closes after a guess on touch screens only', async ({
  page,
  hasTouch,
}) => {
  await openGame(page);
  await input(page).fill(WRONG[0]!);
  await input(page).press('Enter');
  await expect(rows(page)).toHaveCount(1);
  if (hasTouch) await expect(input(page)).not.toBeFocused();
  else await expect(input(page)).toBeFocused();
});

test('six wrong guesses lose', async ({ page }) => {
  await openGame(page);
  for (const name of WRONG.slice(0, 6)) await guess(page, name);

  await expect(result(page).getByRole('heading').first()).toHaveText(
    'Game over',
  );
  await expect(result(page)).toContainText(ANSWER);
  await page.getByRole('button', { name: 'Share result' }).click();
  await expect.poll(() => shared(page)).toContain('6/6');
});

test('the end popup has the answer, its flag and the other games, once', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openGame(page);
  await page.removeLocatorHandler(endDialog(page));
  await guess(page, ANSWER);
  const popup = endDialog(page);
  await expect(popup).toBeVisible();
  await expect(popup.getByText(ANSWER)).toBeVisible();
  await expect(popup.getByText('1/6')).toBeVisible();
  await expect(popup.locator('img[src*="flag"]')).toHaveCount(1);
  await expect(popup.getByRole('link', { name: 'Statle' })).toBeVisible();
  await popup.getByRole('button', { name: 'See result' }).click();
  await expect(popup).toHaveCount(0);

  await page.reload();
  await expect(result(page)).toBeVisible();
  await page.waitForTimeout(500);
  await expect(popup).toHaveCount(0);
});

test('each wrong guess adds the next layer', async ({ page }) => {
  await openGame(page);
  const order = ['rail', 'water', 'cities', 'capital', 'border', 'neighbours'];
  for (let i = 0; i < order.length; i++) {
    await expect(railMap(page)).toHaveAttribute(
      'data-layers',
      order.slice(0, i + 1).join(' '),
    );
    await expect(page.getByText(`${i + 1} / 6`)).toBeVisible();
    await guess(page, WRONG[i]!);
  }
});

/** The share of the map that has the sea's colour. */
const seaShare = (page: import('@playwright/test').Page) =>
  map(page)
    .locator('canvas')
    .evaluate((element: HTMLCanvasElement) => {
      const hex = getComputedStyle(element).getPropertyValue('--mgk-map-sea');
      const sea = [1, 3, 5].map((i) =>
        parseInt(hex.trim().slice(i, i + 2), 16),
      );
      const { data } = element
        .getContext('2d')!
        .getImageData(0, 0, element.width, element.height);
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (sea.every((v, c) => Math.abs(v - data[i + c]!) <= 2)) count++;
      }
      return count / (data.length / 4);
    });

test.describe('the sea file', () => {
  // Requests made through the service worker can pass these tests by.
  test.use({ serviceWorkers: 'block' });

  test('the sea comes with the last clue and not before, as the coast gives the country away', async ({
    page,
  }) => {
    const asked: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/data/sea/')) asked.push(request.url());
    });
    await openGame(page);
    for (const name of WRONG.slice(0, 5)) {
      await page.waitForTimeout(300);
      expect(asked).toEqual([]);
      expect(await seaShare(page)).toBe(0);
      await guess(page, name);
    }
    await expect(railMap(page)).toHaveAttribute('data-layers', /neighbours$/);
    await expect.poll(() => seaShare(page)).toBeGreaterThan(0.2);
    expect(asked).toHaveLength(1);
    await guess(page, ANSWER);
    await expect(result(page)).toBeVisible();
    await expect.poll(() => seaShare(page)).toBeGreaterThan(0.2);
  });

  test('the map is whole without the sea file', async ({ page }) => {
    let asked = 0;
    await page.route('**/data/sea/**', (route) => {
      asked++;
      return route.abort();
    });
    await openGame(page);
    await guess(page, ANSWER);
    await expect(result(page)).toBeVisible();
    await expect(railMap(page)).toHaveAttribute('data-layers', /neighbours$/);
    await expect.poll(() => asked).toBeGreaterThan(0);
    await expect(railMap(page)).not.toHaveAttribute('data-sea');
    expect(await seaShare(page)).toBe(0);
    // The country itself is drawn.
    const drawn = () =>
      map(page)
        .locator('canvas')
        .evaluate((element: HTMLCanvasElement) => element.toDataURL().length);
    await expect.poll(drawn).toBeGreaterThan(20_000);
  });
});

test('a double tap zooms in where it lands', async ({ page, hasTouch }) => {
  await openGame(page);
  const reset = page.getByRole('button', { name: 'Reset view' });
  const canvas = map(page).locator('canvas');
  const picture = () =>
    canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL());
  await expect.poll(async () => (await picture()).length).toBeGreaterThan(5000);
  /**
   * The share of the picture that differs from the first one. Drawn again after
   * a zoom, the same view differs in a few pixels, also after "Reset view".
   */
  const moved = () =>
    canvas.evaluate((element: HTMLCanvasElement & { first?: ImageData }) => {
      const copy = document.createElement('canvas');
      copy.width = element.width;
      copy.height = element.height;
      const context = copy.getContext('2d')!;
      context.drawImage(element, 0, 0);
      const now = context.getImageData(0, 0, copy.width, copy.height);
      element.first ??= now;
      const { data } = element.first;
      return now.data.filter((v, i) => v !== data[i]).length / data.length;
    });
  await moved();
  const box = (await canvas.boundingBox())!;
  const tap = (x: number, y: number) =>
    hasTouch
      ? page.touchscreen.tap(box.x + x, box.y + y)
      : page.mouse.click(box.x + x, box.y + y);

  // One tap, or two far apart in place or in time, do nothing.
  const before = await picture();
  await tap(60, 60);
  await tap(160, 160);
  await page.waitForTimeout(500);
  await tap(160, 160);
  await page.waitForTimeout(500);
  expect(await picture()).toBe(before);
  await expect(reset).toBeHidden();

  await tap(160, 160);
  await tap(162, 161);
  await expect(reset).toBeVisible();
  await page.waitForTimeout(400);
  expect(await moved()).toBeGreaterThan(0.01);

  // From the closest zoom it goes back to the whole map.
  for (let i = 0; i < 9; i++) {
    await page.getByRole('button', { name: 'Zoom in' }).click();
  }
  await tap(160, 160);
  await tap(160, 160);
  await expect(reset).toBeHidden();
  await expect.poll(moved).toBeLessThan(0.001);
});

test('reloading mid-game resumes it', async ({ page }) => {
  await openGame(page);
  await guess(page, WRONG[0]!);
  await guess(page, WRONG[1]!);
  await page.reload();

  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).first()).toContainText(WRONG[0]!);
  await expect(railMap(page)).toHaveAttribute(
    'data-layers',
    'rail water cities',
  );
});

test('a finished game shows its result again, counted once', async ({
  page,
}) => {
  await openGame(page);
  await guess(page, ANSWER);
  await page.reload();

  await expect(result(page).getByRole('heading').first()).toHaveText(
    'You won!',
  );
  await expect(input(page)).toHaveCount(0);
  const items = await page.evaluate(
    () => JSON.parse(localStorage.getItem('trainleHistory.v1')!).items.length,
  );
  expect(items).toBe(1);
  await page.getByRole('button', { name: 'Open stats' }).click();
  await expect(page.getByRole('dialog')).toContainText(ANSWER);
});

test('bad guesses are rejected with a message', async ({ page }) => {
  await openGame(page);
  await guess(page, 'Iceland');
  await submit(page, 'Iceland');
  await expect(page.getByText('Already guessed')).toBeVisible();
  await submit(page, 'Narnia');
  await expect(page.getByText('Country not found')).toBeVisible();
  await expect(rows(page)).toHaveCount(1);
});

test('typing, choosing with the keyboard and Enter guesses', async ({
  page,
}) => {
  await openGame(page);
  await page.keyboard.press('/');
  await expect(input(page)).toBeFocused();
  await input(page).pressSequentially('icel');
  await expect(page.getByRole('option', { name: 'Iceland' })).toBeVisible();
  await input(page).press('ArrowDown');
  await input(page).press('Enter');
  await input(page).press('Enter');
  await expect(rows(page)).toContainText(['Iceland']);
});

test('the dice suggests a country', async ({ page }) => {
  await openGame(page);
  await page.getByRole('button', { name: 'Roll suggestion' }).click();
  await expect(page.getByText('You rolled the dice!')).toBeVisible();
  await expect(input(page)).not.toHaveValue('');
});

test('the language and theme choices are remembered', async ({ page }) => {
  await openGame(page);
  const scheme = () =>
    page.locator('html').getAttribute('data-mantine-color-scheme');
  const before = await scheme();
  await page.locator('.trainle-navbar button').last().click();
  await expect.poll(scheme).not.toBe(before);
  await page.getByRole('button', { name: 'Change language' }).click();
  await page.getByRole('menuitem', { name: 'Français' }).click();
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Pays' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  expect(await scheme()).not.toBe(before);
});

test('the first release’s saved game carries over', async ({ page }) => {
  await page.addInitScript((day) => {
    if (localStorage.getItem('trainleHistory.v1')) return;
    localStorage.setItem(
      `trainle:daily:${day}`,
      JSON.stringify({ iso3: 'IRL', guesses: ['ISL'], status: 'playing' }),
    );
  }, DAY_KEY);
  await openGame(page);
  await expect(rows(page)).toHaveText([/Iceland/]);
});

test('the map zooms and resets', async ({ page }) => {
  await openGame(page);
  const reset = page.getByRole('button', { name: 'Reset view' });
  await expect(reset).toBeHidden();
  const drawing = () =>
    page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await expect.poll(async () => (await drawing()).length).toBeGreaterThan(5000);
  const before = await drawing();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(reset).toBeVisible();
  await expect.poll(drawing).not.toBe(before);
  await reset.click();
  await expect(reset).toBeHidden();
});

test('a failed download can be retried', async ({ page }) => {
  await page.route('**/data/index.json', (route) => route.abort(), {
    times: 1,
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(map(page)).toBeVisible();
});

test('the console stays clean', async ({ page }) => {
  const messages: string[] = [];
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) {
      messages.push(message.text());
    }
  });
  await page.route(/flagcdn\.com|buymeacoffee\.com/, (route) => route.abort());
  // GoatCounter warns that it does not count on localhost.
  await page.route(/gc\.zgo\.at/, (route) =>
    route.fulfill({ contentType: 'text/javascript', body: '' }),
  );
  await openGame(page);
  await guess(page, WRONG[0]!);
  // Some warnings only appear a few seconds after load.
  await page.waitForTimeout(4000);
  expect(messages).toEqual([]);
});

test.describe('on the smallest common phone', () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test('nothing overflows sideways', async ({ page }) => {
    await openGame(page);
    const overflow = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
    expect(await overflow()).toBeLessThanOrEqual(0);
    await guess(page, 'United Arab Emirates');
    expect(await overflow()).toBeLessThanOrEqual(0);
  });
});

test('the result points to the other games, with their state', async ({
  page,
}) => {
  await page.addInitScript((day) => {
    localStorage.setItem(`statle:daily:${day}:state`, '{"guessCount":2}');
    localStorage.setItem(`statle:daily:${day}:finished`, 'won');
  }, DAY_KEY);
  await openGame(page);
  const others = page.getByRole('region', { name: 'More daily games' });
  await expect(others).toHaveCount(0);
  await guess(page, ANSWER);
  await expect(
    others.getByRole('link', { name: /Statle/ }),
  ).toHaveAccessibleName('Done ✓: Statle');
  await expect(
    others.getByRole('link', { name: /Peakle/ }),
  ).toHaveAccessibleName('Play: Peakle');
});

test('on a touch screen two fingers move the map, or one in full screen', async ({
  page,
  browserName,
  hasTouch,
}) => {
  test.skip(browserName !== 'chromium' || !hasTouch, 'needs Chromium touch');
  await openGame(page);
  const session = await page.context().newCDPSession(page);
  const canvas = map(page).locator('canvas');
  const reset = page.getByRole('button', { name: 'Reset view' });
  const picture = () =>
    canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL());
  const scrolled = () => page.evaluate(() => window.scrollY);
  /** Drag fingers from one set of offsets from the map's centre to another. */
  const gesture = async (
    from: number[][],
    to: number[][],
    beforeLift?: () => Promise<void>,
  ) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    const box = (await map(page).boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    const touch = (type: string, at: number[][]) =>
      session.send('Input.dispatchTouchEvent', {
        type: type as 'touchStart',
        touchPoints: at.map(([dx, dy], id) => ({ x: x + dx!, y: y + dy!, id })),
      });
    await touch('touchStart', from);
    for (let step = 1; step <= 8; step++) {
      await touch(
        'touchMove',
        from.map((start, i) =>
          start.map(
            (value, axis) => value + ((to[i]![axis]! - value) * step) / 8,
          ),
        ),
      );
    }
    await beforeLift?.();
    await touch('touchEnd', []);
  };
  const swipeUp = (beforeLift?: () => Promise<void>) =>
    gesture([[0, 60]], [[0, -60]], beforeLift);
  const pinch = (from: number, to: number) =>
    gesture(
      [
        [-from, 0],
        [from, 0],
      ],
      [
        [-to, 0],
        [to, 0],
      ],
    );

  const hint = page.locator('.mgk-map-hint');

  // On the page a swipe scrolls, and the hint leaves with the finger.
  await swipeUp(async () => expect(hint).toHaveCSS('opacity', '1'));
  await expect(hint).toHaveCSS('opacity', '0', { timeout: 1000 });
  await expect.poll(scrolled).toBeGreaterThan(0);
  await expect(reset).toBeHidden();

  // Two fingers zoom, and one finger still scrolls afterwards.
  await pinch(30, 90);
  await expect(reset).toBeVisible();
  await swipeUp();
  await expect.poll(scrolled).toBeGreaterThan(0);

  // In full screen one finger pans and the page stays put.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole('button', { name: 'Full screen' }).click();
  await expect(reset).toBeVisible();
  const before = await picture();
  await swipeUp();
  await expect.poll(picture).not.toBe(before);
  expect(await scrolled()).toBe(0);
  await expect(hint).toHaveCSS('opacity', '0');
  await page.getByRole('button', { name: 'Exit full screen' }).click();
  await swipeUp();
  await expect.poll(scrolled).toBeGreaterThan(0);
});

test('the map fills the window and Escape closes it', async ({ page }) => {
  await openGame(page);
  const fills = async () => {
    await page.getByRole('button', { name: 'Full screen' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Full screen map' }),
    ).toBeVisible();
    const size = page.viewportSize()!;
    await expect
      .poll(() => map(page).boundingBox())
      .toEqual({ x: 0, y: 0, ...size });
    // The drawing is clean: painting it again changes nothing. A redrawn image
    // (the hillshade) may differ by a level or two on a GPU canvas.
    const canvas = map(page).locator('canvas');
    // How many values differ by more than that from the last picture kept.
    const changed = () =>
      canvas.evaluate((element: HTMLCanvasElement & { kept?: ImageData }) => {
        const copy = document.createElement('canvas');
        copy.width = element.width;
        copy.height = element.height;
        const context = copy.getContext('2d', { willReadFrequently: true })!;
        context.drawImage(element, 0, 0);
        const now = context.getImageData(0, 0, copy.width, copy.height);
        const before = element.kept?.data;
        element.kept = now;
        return before
          ? now.data.filter((v, i) => Math.abs(v - before[i]!) > 2).length
          : 0;
      });
    await page.waitForTimeout(300);
    await changed();
    await canvas.dispatchEvent('wheel', { deltaY: 0, clientX: 1, clientY: 1 });
    await page.waitForTimeout(100);
    expect(await changed()).toBe(0);
    // Nothing of the page lies on top.
    const covered = await page.evaluate(() =>
      [0.02, 0.5, 0.9].every((y) =>
        document
          .elementFromPoint(innerWidth / 2, innerHeight * y)
          ?.closest('.mgk-map-full'),
      ),
    );
    expect(covered).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  };
  await fills();
  await guess(page, ANSWER);
  // The sea fades in once its file is there.
  await expect(railMap(page)).toHaveAttribute('data-sea', 'true');
  await page.waitForTimeout(MAP_FADE_MS);
  await fills();
});

for (const [name, spoil] of [
  [
    'blocked',
    () =>
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          throw new DOMException('blocked', 'SecurityError');
        },
      }),
  ],
  [
    'full',
    () => {
      Storage.prototype.setItem = () => {
        throw new DOMException('full', 'QuotaExceededError');
      };
    },
  ],
  [
    'damaged',
    () =>
      localStorage.setItem(
        'trainleHistory.v1',
        '{"v":1,"items":[null,{"date":"2026-12-22"}]}',
      ),
  ],
] as const) {
  // The fixture fails the test on any uncaught error.
  test(`the game opens and plays with browser storage ${name}`, async ({
    page,
  }) => {
    await page.addInitScript(spoil);
    await openGame(page);
    await guess(page, WRONG[0]!);
    await guess(page, ANSWER);
    await expect(result(page)).toBeVisible();
    await page.getByRole('button', { name: 'Open stats' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Statistics' }),
    ).toBeVisible();
  });
}

test('the About section waits below the first screen, in every language', async ({
  page,
}) => {
  await openGame(page);
  for (const [language, title] of [
    ['en', 'About Trainle'],
    ['es', 'Sobre Trainle'],
    ['fr', 'À propos de Trainle'],
    ['de', 'Über Trainle'],
  ] as const) {
    await page.evaluate(
      (l) => localStorage.setItem('trainle-lang', l),
      language,
    );
    await page.reload();
    const about = page.getByRole('region', { name: title });
    await expect(about.getByRole('link', { name: 'Statle' })).toBeVisible();
    const { y } = (await about.boundingBox())!;
    expect(y).toBeGreaterThanOrEqual(page.viewportSize()!.height);
    // Translated: only English has the English sentence.
    await expect(about.getByText('is a free daily geography game')).toHaveCount(
      language === 'en' ? 1 : 0,
    );
  }
});
