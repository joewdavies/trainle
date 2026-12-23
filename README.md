<div align="center">

<a href="https://joewdavies.github.io/trainle/"><img src="public/android-chrome-192x192.png" alt="Trainle logo" width="112" /></a>

# Trainle

**Guess the country from its railways.**

A free daily geography game. One puzzle a day, six guesses, no account needed.

[![Play today's puzzle](https://img.shields.io/badge/Play_today's_puzzle-006e5c?style=for-the-badge)](https://joewdavies.github.io/trainle/)

[![CI](https://github.com/joewdavies/trainle/actions/workflows/ci.yml/badge.svg)](https://github.com/joewdavies/trainle/actions/workflows/ci.yml)
[![Licence: Apache 2.0](https://img.shields.io/badge/licence-Apache_2.0-blue)](LICENSE)

</div>

<table>
  <tr>
    <td align="center" width="33%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/start-dark.png" />
        <img src="docs/start-light.png" alt="A railway network with no borders" width="260" />
      </picture>
      <br /><sub>Start with only the railways</sub>
    </td>
    <td align="center" width="33%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/playing-dark.png" />
        <img src="docs/playing-light.png" alt="Cities, the capital and the border added after four guesses" width="260" />
      </picture>
      <br /><sub>Each miss adds a layer</sub>
    </td>
    <td align="center" width="33%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/won-dark.png" />
        <img src="docs/won-light.png" alt="The labelled map of Australia" width="260" />
      </picture>
      <br /><sub>The answer, with its facts</sub>
    </td>
  </tr>
</table>

## How to play

1. You see only the country's railways. Thick orange lines are high-speed.
2. Guess a country.
3. A wrong guess shows the **distance, direction and proximity** to the answer,
   and adds a layer to the map:

   lakes and rivers → major cities → the capital → the border → neighbouring
   countries

The network is always fitted to the frame, so its size gives nothing away.

> [!TIP]
> Double-tap or pinch to zoom, or open the map in full screen to move it with one
> finger.

## More daily games

<table>
  <tr>
    <td align="center">
      <a href="https://joewdavies.github.io/statle/"><img src="https://raw.githubusercontent.com/joewdavies/statle/main/public/android-chrome-192x192.png" alt="Statle" width="96" /></a>
      <br /><b><a href="https://joewdavies.github.io/statle/">Statle</a></b>
      <br />Guess the country from its statistics.
      <br /><sub><a href="https://github.com/joewdavies/statle">Source code</a></sub>
    </td>
    <td align="center">
      <a href="https://joewdavies.github.io/peakle/"><img src="https://raw.githubusercontent.com/joewdavies/peakle/main/public/android-chrome-192x192.png" alt="Peakle" width="96" /></a>
      <br /><b><a href="https://joewdavies.github.io/peakle/">Peakle</a></b>
      <br />Find the country's highest point.
      <br /><sub><a href="https://github.com/joewdavies/peakle">Source code</a></sub>
    </td>
  </tr>
</table>

All of them are built on [minigame-kit](https://github.com/joewdavies/minigame-kit).

## Run locally

Needs Node.js (current LTS).

```sh
npm ci
npm run dev        # http://localhost:5173/trainle/
npm test           # unit tests
npm run build      # type check and production build in dist/
npm run test:e2e   # browser tests against the build
npm run test:visual # screenshot comparisons
npm run check      # everything CI runs
```

Playwright needs a browser: `npx playwright install chromium`, or set
`PW_CHANNEL=msedge` (or `chrome`) to use an installed one. CI also runs the
iPhone tests on WebKit; set `PW_WEBKIT=1` to do the same locally.

`npm run screenshots` retakes the pictures above and `npm run icons` redraws the
logo and app icons. Screenshot baselines are kept per operating system; after a
meant change run `npm run test:visual -- --update-snapshots`, and for Linux
delete `tests/visual/__screenshots__/linux` so CI records them, then commit the
files from its artifact.

## Rebuild the data

The processed data in `public/data` is committed, so the site builds without
Python. To refresh it (Python 3.11 or later, about 200 MB of downloads, a few
minutes):

```sh
pip install -r pipeline/requirements.txt
python pipeline/fetch.py            # raw files into pipeline/cache (not committed)
python pipeline/build.py            # writes public/data and pipeline/report.md
python pipeline/sea.py              # then the sea around each country, public/data/sea
npm test                            # checks the new data
```

`fetch.py` keeps what it already has; add `--force` to download again.
`build.py --only ESP,JPN` builds a quick subset while developing, but writes
only those countries, so run a full build before committing.

Settings, exclusions, difficulty overrides and aliases are in
`pipeline/config.yaml`; the end-of-game facts are in `pipeline/facts.yaml`.
Check [`pipeline/report.md`](pipeline/report.md) afterwards.

> [!NOTE]
> **Rebuild locally for now.** QLever answered 403 to GitHub's runners (December
> 2026), so the workflow below stops at the download.

The **Rebuild map data** workflow does the same on GitHub and opens a pull
request. It needs _Settings → Actions → General → Allow GitHub Actions to create
and approve pull requests_. Untick **Open a pull request** for a dry run that
only builds, tests and uploads the report. GitHub does not start CI for pull requests opened
this way; close and reopen the pull request to run it.

## How the daily schedule works

- A new puzzle starts at your local midnight. Puzzle #1 is 7 December 2026.
- There is no server. Each browser replays the schedule from launch: for every
  day, a random generator seeded with the date picks one country that has not
  appeared in the last 100 days.
- Monday and Tuesday are easy (difficulty 1), Wednesday to Friday medium,
  weekends hard.
- Because the schedule is computed from the list of countries, **adding or
  removing a country, or changing a difficulty, reshuffles it**, including for
  a game already started that day. Merge data refreshes that change the list
  with that in mind.

## Deployment

A push to `main` builds and deploys to GitHub Pages (`deploy.yml`). The
repository has to be public (or on a paid plan) with _Settings → Pages → Source:
GitHub Actions_; while it is private the workflow is skipped. `ci.yml` lints,
type-checks, tests, builds, checks the bundle size and compares screenshots on
every push.

## Data sources and licences

| Data                      | Source                                                                                                             | Licence                            |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| Railways                  | [OpenStreetMap](https://www.openstreetmap.org/copyright), via [QLever](https://qlever.dev/osm-planet)              | © OpenStreetMap contributors, ODbL |
| Boundaries, places, water | [Natural Earth](https://www.naturalearthdata.com/) 1:10m (German view)                                             | Public domain                      |
| Hillshade                 | [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (rendered by `scripts/relief.ts`; notices in NOTICE) | Per source                         |
| Length check only         | CIA World Factbook, via [factbook.json](https://github.com/factbook/factbook.json)                                 | Public domain                      |

The files in `public/data` that contain railways are a derived database under the
[ODbL](https://opendatacommons.org/licenses/odbl/). The code is under the
Apache License 2.0 (see `LICENSE` and `NOTICE`).

Borders shown do not imply any position on disputed territories. Trainle is not
affiliated with the Melbourne train-station game at trainle.fun.

Design choices are recorded in [DECISIONS.md](DECISIONS.md).

## Privacy

No cookies, ads or accounts. Everything is stored in your browser.
[GoatCounter](https://www.goatcounter.com/) counts visits and wins anonymously.
