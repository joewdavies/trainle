// Renders the app icons and social preview image: npm run icons
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';

// A tiny rail network: black lines with one high-speed line.
const network = `
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <g stroke="#e9ecef" stroke-width="22">
      <path d="M96 150 L196 190 L256 262 L226 372 L150 420"/>
      <path d="M256 262 L372 300 L428 396"/>
      <path d="M196 190 L300 96"/>
    </g>
    <path d="M92 330 L168 296 L256 262 L334 178 L420 130" stroke="#ff922b" stroke-width="36"/>
  </g>
  <circle cx="256" cy="262" r="40" fill="#141517" stroke="#e9ecef" stroke-width="18"/>`;

const icon = (radius, scale = 1) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">` +
  `<rect width="512" height="512" rx="${radius}" fill="#141517"/>` +
  `<g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${network}</g></svg>`;

const social = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#141517"/>
  <g transform="translate(90 75) scale(0.94)">${network}</g>
  <g font-family="system-ui, 'Segoe UI', sans-serif" fill="#f1f3f5">
    <text x="620" y="300" font-size="112" font-weight="700">TRAINLE</text>
    <text x="624" y="372" font-size="34" fill="#adb5bd">Guess the country</text>
    <text x="624" y="418" font-size="34" fill="#adb5bd">from its railways</text>
  </g>
</svg>`;

writeFileSync('public/favicon.svg', icon(96).replace(/\n\s*/g, ''));

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL });
const page = await browser.newPage();

async function render(svg, width, height, path) {
  await page.setViewportSize({ width, height });
  await page.setContent(
    `<style>body{margin:0}svg{display:block;width:${width}px;height:${height}px}</style>${svg}`,
  );
  await page.screenshot({ path, omitBackground: true });
}

await render(icon(96), 192, 192, 'public/icon-192.png');
await render(icon(96), 512, 512, 'public/icon-512.png');
await render(icon(0, 0.78), 512, 512, 'public/icon-maskable.png');
await render(icon(0, 0.9), 180, 180, 'public/apple-touch-icon.png');
await render(social, 1200, 630, 'public/og-image.png');
await browser.close();
