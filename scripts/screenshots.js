// Takes the README screenshots: npm run build && npm run screenshots
// A saved round chooses the country, so no real daily answer is spoiled.
import { chromium, devices } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';

const OUT = process.env.SHOT_DIR ?? 'docs';
const DATE = '2026-12-07';
mkdirSync(OUT, { recursive: true });

const server = await preview({ preview: { port: 4318, strictPort: true } });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL });

async function shot(name, { iso3, guesses = [], status = 'playing', ...rest }) {
  const context = await browser.newContext({
    ...devices['iPhone 13'],
    viewport: { width: 390, height: 760 },
    colorScheme: rest.scheme ?? 'light',
    reducedMotion: 'reduce',
    locale: 'en-GB',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(`${DATE}T12:00:00`));
  await page.addInitScript(
    ([date, round, help]) => {
      if (!help) localStorage.setItem('trainle:seen-help', 'true');
      if (round)
        localStorage.setItem(`trainle:daily:${date}`, JSON.stringify(round));
    },
    [DATE, iso3 ? { iso3, guesses, status } : null, !!rest.help],
  );
  await page.goto('http://localhost:4318/trainle/');
  await page.getByTestId('map').waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${name}.png`, scale: 'css' });
  await context.close();
}

await shot('start', { iso3: 'ESP' });
await shot('playing', { iso3: 'JPN', guesses: ['FRA', 'CHN', 'KOR', 'TWN'] });
await shot('won', {
  iso3: 'ITA',
  guesses: ['ESP', 'GRC', 'ITA'],
  status: 'won',
});
await shot('dark', {
  iso3: 'IND',
  guesses: ['BRA', 'PAK', 'THA', 'IRN', 'BGD'],
  scheme: 'dark',
});

await browser.close();
await server.close();
