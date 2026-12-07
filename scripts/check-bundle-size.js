// Fails the build when the JavaScript needed for first load exceeds the budget.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const BUDGET = 100_000;
const html = readFileSync('dist/index.html', 'utf8');
const files = [
  ...html.matchAll(/(?:src|href)="\/trainle\/(assets\/[^"]+\.js)"/g),
];
if (files.length === 0) throw new Error('No scripts found in dist/index.html');

let total = 0;
for (const [, file] of files) {
  const size = gzipSync(readFileSync(`dist/${file}`), { level: 9 }).length;
  total += size;
  console.log(`${file}: ${(size / 1000).toFixed(1)} KB gzipped`);
}
console.log(
  `Initial JS: ${(total / 1000).toFixed(1)} KB (budget ${BUDGET / 1000} KB)`,
);
if (total > BUDGET) process.exit(1);
