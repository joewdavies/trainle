# Agent notes

Trainle: guess the country from its railways. Built on `@joewdavies/minigame-kit`
(shared with Statle and Peakle).

## Rules

- **Work on `main`**: commit and push straight to it, no feature branches. Only
  commit or push when asked. Commits and PRs carry no AI attribution.
- Shared UI comes from the kit (`C:\Github\minigame-kit`). Change the kit and bump
  the tag here rather than copying components, and never edit `node_modules`.
- Pushing to `main` runs CI and deploys to GitHub Pages, so check CI afterwards.

## Before pushing

CI runs `npm run lint` (ESLint, **Prettier** and `minigame-check`), the unit tests
and the Playwright e2e tests. Run the same locally:

- `npm run lint`, `npx tsc --noEmit`, `npx vitest run`
- `npm run build`, then `npx playwright test tests/e2e`. Playwright serves the
  built `dist` through `vite preview` and reuses a running server, so a stale
  build makes tests see old behaviour. Rebuild first.
- Run Prettier (`npx prettier --write <files>`) on anything you touch, docs
  included. Formatting was what failed CI most often.
- Do not run `vitest` while `pipeline/build.py` is still writing
  `public/data`: it fails with "no tests" until the build finishes.
- Update the tests with any change in behaviour. The layer order is asserted in
  `src/data.test.ts` (step numbers), `src/lib/game.test.ts` and
  `tests/e2e/game.spec.ts` (`each wrong guess adds the next layer`, `reloading
mid-game resumes it`).
- The visual tests (`tests/visual`) and the README screenshots in `docs/` go
  stale when the clues, legend or result map change. Regenerate the visual
  tests where CI's fonts match. The README ones can be taken anywhere with
  `npm run build && npm run screenshots`.

## Clues

- The map gains one layer per wrong guess, in `MAP_LAYERS`
  (`src/lib/game.ts`): railways, water, cities, capital, border, neighbours.
  The first clue is the railways alone.
- **The order is a difficulty lever, and a clue must never give the shape
  away early.** A coastline traces most of a coastal country's outline, so the
  water layer is lakes and rivers only, clipped to the country's border.
  Only countries with next to no inland water (islands, deserts, such as the
  UAE, Cuba, Mauritania, Tunisia, Taiwan, Denmark) keep the coastline, so that
  clue is not empty.
- **Every wrong guess must show something new for every country**, and the
  test `every wrong guess shows something new` in `src/data.test.ts` enforces
  it. Reordering layers can break it: the view only zooms out when a layer
  needs it, so neighbours before the border left Ghana, Madagascar and Uganda
  with nothing new. Swap an order, then run that test and read the failures.
- Water is measured inside the country and inside the starting view, not
  anywhere in the window. A country whose water lies outside the starting view
  shows nothing at that step.
- The legend (`RailMap.tsx`, `app.css`) lists Railway, High-speed, and adds City
  and Capital as those layers appear. A new layer type needs a key and all four
  translations in `src/i18n/index.ts`.
- When the result is shown, the country outline has a drop shadow
  (`shadow` in `draw.ts`, colour `--map-shadow` in `tokens.css`). Canvas shadow
  blur and offset are in device pixels, not map units, so scale by `ratio`.
- Changing what a layer contains, or their order, changes in-progress games,
  because layers are derived from the guess count.

## Data pipeline

- `python pipeline/build.py` rebuilds `public/data` and `pipeline/report.md`
  from the raw files in `pipeline/cache` (about 90 seconds; `fetch.py` fills the
  cache). Output is the data the game ships, so commit it.
- Read and write files as UTF-8 (`encoding='utf-8'`), and keep a file's line
  endings when scripting edits: on Windows the default codec fails on the
  accented text in the pipeline files and docs.

- `python pipeline/sea.py` writes `public/data/sea` from the published countries
  (about two and a half minutes). Run it after `build.py`: its land is made of the
  lines in the country files, so that the sea meets them exactly.

## Analytics

- GoatCounter (`trainle.goatcounter.com`): the script is in `index.html`, and
  `src/lib/analytics.ts` sends `won-N` or `failed` once when a game ends during
  a visit (not when a finished game is reloaded).
- GoatCounter logs a console warning on localhost, so the e2e test
  `the console stays clean` stubs the script. Keep that stub.
- Help & About carries the privacy wording, translated. Update it, the README
  and `DECISIONS.md` if analytics change.

## Docs to keep in step

`README.md` (how to play), `DECISIONS.md` (why), `AUDIT.md` (comparison with
Statle) and this file.
