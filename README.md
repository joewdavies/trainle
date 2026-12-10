# Trainle

A daily geography game: one mystery country, only its railway network, six
guesses. A sister game to [Statle](https://joewdavies.github.io/statle/), built
on the same [minigame kit](https://github.com/joewdavies/minigame-kit).

**Play: <https://joewdavies.github.io/trainle/>**

| Start                                | After four guesses                                               | Game over                                    | Dark mode                    |
| ------------------------------------ | ---------------------------------------------------------------- | -------------------------------------------- | ---------------------------- |
| ![Only the railways](docs/start.png) | ![Coastline, cities, capital and border added](docs/playing.png) | ![Labelled map and factsheet](docs/lost.png) | ![A dark map](docs/dark.png) |

## How to play

1. You see only the country's railways. Thick orange lines are high-speed.
2. Guess a country.
3. A wrong guess shows the distance, direction and proximity to the answer, and
   adds a layer to the map: major cities, then the capital, the coastline and
   large lakes, the border and finally the neighbouring countries.
4. The network is always fitted to the frame, so its size gives nothing away.

Screens, controls, statistics and the shared result are the kit's, so they work
as in Statle. Everything is stored in your browser: there are no accounts, ads
or cookies. [GoatCounter](https://www.goatcounter.com/) counts visits and
wins anonymously.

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
npm test                            # checks the new data
```

`fetch.py` keeps what it already has; add `--force` to download again.
`build.py --only ESP,JPN` builds a quick subset while developing, but writes
only those countries, so run a full build before committing.

Settings, exclusions, difficulty overrides and aliases are in
`pipeline/config.yaml`; the end-of-game facts are in `pipeline/facts.yaml`.
Check [`pipeline/report.md`](pipeline/report.md) afterwards.

> **Rebuild locally for now.** QLever answered 403 to GitHub's runners (December
> 2026), so the workflow below stops at the download.

The **Rebuild map data** workflow does the same on GitHub and opens a pull
request. It needs _Settings → Actions → General → Allow GitHub Actions to create
and approve pull requests_. Untick **Open a pull request** for a dry run that
only builds, tests and uploads the report. GitHub does not start CI for pull requests opened
this way; close and reopen the pull request to run it.

## Data sources and licences

| Data                      | Source                                                                                                | Licence                            |
| ------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Railways                  | [OpenStreetMap](https://www.openstreetmap.org/copyright), via [QLever](https://qlever.dev/osm-planet) | © OpenStreetMap contributors, ODbL |
| Boundaries, places, water | [Natural Earth](https://www.naturalearthdata.com/) 1:10m                                              | Public domain                      |
| Length check only         | CIA World Factbook, via [factbook.json](https://github.com/factbook/factbook.json)                    | Public domain                      |

The files in `public/data` that contain railways are a derived database under the
[ODbL](https://opendatacommons.org/licenses/odbl/). The code is under the
Apache License 2.0 (see `LICENSE` and `NOTICE`).

Borders shown do not imply any position on disputed territories. Trainle is not
affiliated with the Melbourne train-station game at trainle.fun.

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

Design choices are recorded in [`DECISIONS.md`](DECISIONS.md).
