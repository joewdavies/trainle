// Takes the README screenshots: npm run build && npm run screenshots
// Uses a fixed day, so check it is not a day still to be played.
import { chromium, devices } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';

const DAY = '2026-12-07T12:00:00';
const WRONG = ['Fiji', 'Iceland', 'Nepal', 'Cuba'];
mkdirSync('docs', { recursive: true });

const server = await preview({ preview: { port: 4319, strictPort: true } });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL });

async function shot(name, { guesses = [], status, scheme = 'light' }) {
  const context = await browser.newContext({
    ...devices['iPhone 13'],
    viewport: { width: 390, height: 760 },
    reducedMotion: 'reduce',
    locale: 'en-GB',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(DAY));
  await page.addInitScript(
    ([key, round, theme]) => {
      localStorage.setItem('mantine-color-scheme-value', theme);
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
  await page.waitForTimeout(800);
  await page.screenshot({ path: `docs/${name}.png`, scale: 'css' });
  await context.close();
}

await shot('start', {});
await shot('playing', { guesses: WRONG });
await shot('lost', { guesses: [...WRONG, 'Malta', 'Cyprus'], status: 'lost' });
await shot('dark', { guesses: WRONG.slice(0, 2), scheme: 'dark' });

await browser.close();
await server.close();
