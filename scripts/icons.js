// Renders the logo, app icons and social images in Statle's style: black line
// art for the header, white on green for icons. Run with: npm run icons
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { IconTrain } from '@tabler/icons-react';

const GREEN = '#006E5C'; // token-ok: the icon background shared with Statle

const train = (colour, size) =>
  renderToStaticMarkup(
    createElement(IconTrain, { size, stroke: 2, color: colour }),
  );

const page = (body, background = 'transparent') =>
  `<style>body{margin:0;width:100vw;height:100vh;display:flex;flex-direction:column;` +
  `align-items:center;justify-content:center;background:${background};color:white;` +
  `font:700 10px 'Segoe UI',system-ui,sans-serif;white-space:nowrap}</style>${body}`;

/** The big square icon: train, name and, when there is room, the tagline. */
const badge = (width, tagline) =>
  page(
    train('white', width * 0.42) +
      `<div style="font-size:${width * 0.22}px;line-height:1">Trainle</div>` +
      (tagline
        ? `<div style="font-size:${width * 0.085}px;margin-top:${width * 0.02}px">Guess the country!</div>`
        : ''),
    GREEN,
  );

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL });
const tab = await browser.newPage();

async function render(html, width, height, path) {
  await tab.setViewportSize({ width, height });
  await tab.setContent(html);
  const options = path.endsWith('.jpg')
    ? { path, quality: 85 }
    : { path, omitBackground: true };
  return tab.screenshot(options);
}

mkdirSync('public/img', { recursive: true });
await render(
  page(train('black', 232)),
  232,
  232,
  'public/img/trainle-icon.png',
);
await render(
  page(train('white', 232)),
  232,
  232,
  'public/img/trainle-icon-darkmode.png',
);

const small = (size) => page(train('white', size * 0.86), GREEN);
await render(small(16), 16, 16, 'public/favicon-16x16.png');
const png32 = await render(small(32), 32, 32, 'public/favicon-32x32.png');
await render(small(48), 48, 48, 'public/favicon-48x48.png');
await render(small(180), 180, 180, 'public/apple-touch-icon.png');
await render(badge(192, false), 192, 192, 'public/android-chrome-192x192.png');
await render(badge(512, true), 512, 512, 'public/android-chrome-512x512.png');
await render(badge(341, true), 341, 341, 'public/img/og-image-small.jpg');
await render(badge(600, true), 1200, 630, 'public/img/og-image.png');
await browser.close();

// An .ico file holding the 32 px PNG.
const header = Buffer.alloc(22);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);
header.writeUInt8(32, 6);
header.writeUInt8(32, 7);
header.writeUInt16LE(1, 10);
header.writeUInt16LE(32, 12);
header.writeUInt32LE(png32.length, 14);
header.writeUInt32LE(22, 18);
writeFileSync('public/favicon.ico', Buffer.concat([header, png32]));
