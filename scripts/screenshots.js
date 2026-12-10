// Takes the README screenshots: npm run build && npm run screenshots
// Uses a fixed day, so check it is not a day still to be played.
import { chromium, devices } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';

const DAY = '2026-12-07T12:00:00';
// The answer on that day.
const ANSWER = 'Australia';
const WRONG = ['Fiji', 'Iceland', 'Nepal', 'Cuba'];
mkdirSync('docs', { recursive: true });

const server = await preview({ preview: { port: 4319, strictPort: true } });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL });

async function shot(name, { guesses = [], status, scheme = 'light' }) {
  const context = await browser.newContext({
    ...devices['iPhone 13'],
    viewport: { width: 390, height: 760 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
    locale: 'en-GB',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(DAY));
  await page.addInitScript(
    ([key, round, theme]) => {
      localStorage.setItem('mantine-color-scheme-value', theme);
      localStorage.setItem('trainle:christmas-decorations', 'off');
      if (round) localStorage.setItem(key, round);
    },
    [
      `trainle:daily:${DAY.slice(0, 10)}:state`,
      guesses.length
        ? JSON.stringify({
            guesses: [...guesses, '', '', '', '', '', ''].slice(0, 6),
            guessCount: guesses.length,
            gameStatus: status ?? 'playing',
          })
        : null,
      scheme,
    ],
  );
  await page.goto('http://localhost:4319/trainle/');
  await page.getByTestId('map').waitFor();
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `docs/${name}-${scheme}.png` });
  await context.close();
}

for (const scheme of ['light', 'dark']) {
  await shot('start', { scheme });
  await shot('playing', { guesses: WRONG, scheme });
  await shot('won', { guesses: [...WRONG, ANSWER], status: 'won', scheme });
}

await browser.close();
await server.close();
