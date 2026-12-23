# Decisions

Non-obvious choices, and why.

## Data

- **QLever instead of Overpass or Geofabrik.** Both public Overpass servers
  tried were refusing requests, and overpass-api.de says it is not for bulk
  automated use. Geofabrik for the whole world is about 80 GB. QLever's OSM
  planet endpoint returns every main-line way (1.5 million) in one query of about
  a minute. If it disappears, `pipeline/fetch.py` is the only part to replace.
- **Filters.** `railway=rail|narrow_gauge`; no `service=*`; no
  `usage=industrial|military|tourism|leisure|test` (`leisure` and `test` added to
  the brief's list); no `disused|abandoned|railway:preserved=yes`.
- **High-speed** is `highspeed=yes` or `maxspeed` of 200 km/h or more, with mph
  converted. This follows the tags, so upgraded conventional lines count.
- **Parallel tracks are collapsed** to one line before measuring, so lengths are
  route kilometres, comparable with the Factbook. Without this, double track
  counts twice.
- **Ways are assigned to countries** by testing both ends and the middle, and
  split only when those disagree. Points just offshore snap to the nearest
  country within about 5 km.
- **Ways are chained before collapsing tracks**, and short overlaps are kept.
  OpenStreetMap splits lines at every bridge; handling ways one by one left
  hundreds of small breaks, which the clean-up then turned into long gaps.
- **Simplification** is per merged line with fixed endpoints, which keeps the
  network connected. Short spurs off junctions and specks are removed, and the
  build fails if that removes more than 15 % of any network (`report.md`,
  "Drawn"). A file over the size budget is coarsened until it fits.
- **Which territory is drawn:** the mainland, plus territory with rail within
  500 km of it or holding 10 % of the network, plus islands within 120 km. So
  Alaska and Kaliningrad are left off the maps, because including them would
  shrink the rest and give the answer away. Their rail still counts in the length.
- **Excluded although over 300 km:** Dominican Republic, Ecuador, Liberia,
  Philippines and Venezuela have no recognisable network.
- **Map gestures on touch screens** follow Google Maps embeds. On the page, one
  finger scrolls past the map and two fingers pan and pinch it. A "Use two
  fingers to move the map" message shows while one finger drags and goes when it
  lifts. The full screen button opens the map over the whole window, where one
  finger pans. It is our own overlay, because iPhones allow the browser's full
  screen for video only. We also tried letting one finger pan once the map was
  zoomed in, and chose Google's way because it rests on its user studies.
  A mouse drags to pan everywhere. All of it is the kit's `GameMap`, shared with
  Peakle, which also moves the last picture while a finger is down instead of
  drawing every line again: large countries stuttered.
- **Boundaries** are Natural Earth's German point of view
  (`ne_10m_admin_0_countries_deu`), the same as every game in the family (kit
  issue #8): Crimea is in Ukraine and Western Sahara is apart from Morocco. The
  list of countries and their difficulties are the same as with the default
  view, so the daily schedule did not change. Northern Cyprus and Somaliland
  are merged into Cyprus and Somalia.
- **Lakes and rivers.** Landlocked countries also get major rivers in the water
  layer, and smaller ones where there is next to no water, or their second clue
  would be empty. The water clue leaves out the coastline, which traces most of
  a coastal country's outline and gave it away on guess two. Only countries with
  next to no inland water keep it. Rivers and lakes are clipped to the country,
  so none run across the border.
- **The sea** and large lakes are blue only with the last clue and on the result,
  because the coast gives the country away. The file is not even requested
  earlier. Near the country the land is made of the lines already drawn; further
  out it is coarser Natural Earth land.
- **Neighbours** are every other country outline near the frame, so islands such
  as Japan still get something. New Zealand has none, and the map says so.
- **Difficulty** score: 0.5 population + 0.3 route length + 0.2 high-speed length
  (logs, scaled 0–1), split 30/40/30, then overridden by hand for 41 countries:
  population alone rated DR Congo "easy". The overrides are a judgement about
  how recognisable each network is and are worth a review.
- **Capitals** are the official one, except where the seat of government is the
  usual answer (Netherlands, South Africa, Tanzania, Sri Lanka). Israel's is
  Natural Earth's (Jerusalem), which many states and the EU do not recognise;
  change it under `capitals` in `config.yaml` if you prefer.
- **City names** are Natural Earth's English, Spanish, French and German, with a
  short list of corrections in `config.yaml`. They were not all checked.
- **Coordinates** are delta-encoded integers, about a third of a simplification
  step apart.
- **Facts** were written by hand, kept to one sentence and chosen not to date.
  They are worth a proofread by someone who knows the country.

## Game

- **Distance** is between the centres of each country's largest part.
  **Direction** is the rhumb line and **proximity** `100 − km/20000`, as in
  Statle, with wrong guesses capped at 99 %. Unlike Statle, bordering countries
  are not shown as 1 km: that would change the game's rules.
- **The capital stays hidden** at the "major cities" step and appears at the
  next, so that step always adds something.
- **Schedule** is recomputed in the browser from launch day; see the README for
  what a data change does to it.
- **Launch date** is 2026-12-07. Never move it now the game is public.
- **The view zooms out** when the capital, border or neighbours would fall
  outside the frame. It starts fitted to the railways, so size still gives
  nothing away, and a unit test checks that every wrong guess shows something
  new for every country.

## Shared look (December 2026)

- **Statle is the reference**, and everything shared comes from
  `@joewdavies/minigame-kit`: see its `DESIGN.md`. This replaced Preact and
  hand-written CSS with Statle's React and Mantine.
- **The kit is a public GitHub repository with tagged releases**, and is not
  published to any registry. Each game installs one pinned tag
  (`github:joewdavies/minigame-kit#v0.2.1`), and the lockfile records its commit.
  To move to a newer kit, change the tag and check the screenshots.
- **Size budget 220 KB** (about 202 KB): React and Mantine. The statistics' world
  map loads when statistics are first opened.
- **The picker offers the kit's 197 countries**, not the earlier list of about
  240 with territories. `src/lib/codes.ts` maps them to this game's data.
- **The share text is Statle's**, replacing the square-per-guess line.
- **Where the brief and Statle differed, Statle won:** there are no statistics on
  the game-over screen, only "New puzzle at
  local midnight" and the statistics button.
- **The result map** lifts the country off the page with a drop shadow.
- **Map lines:** coastlines and borders are drawn thinner than the railways,
  which are the puzzle (`LINE_WIDTHS` in `src/map/draw.ts`).
- **Practice mode and the first-visit instructions are gone.** Saved games from
  the first release are carried over by `src/lib/migrate.ts`; its totals-only
  statistics are rebuilt from the saved days.
- **French and German** were added with Statle's language menu, including facts
  and city names. They were not checked by native speakers.

## Technology

- **Canvas for every map**, not SVG: one code path, and pinch-zoom only changes a
  transform.
- **System fonts**, no web fonts. The only third-party requests are Statle's own:
  the flag on a win and the "Buy Me A Coffee" button in Help & About.
- **Analytics** are GoatCounter, as in Statle: page views and a won or failed
  event, with no cookies or personal data. Help & About says so.
- **A service worker** keeps the day's game playable offline, which Statle does
  not do. It has no visible part.
- **Browser tests** run the iPhone viewport on WebKit (Safari's engine) in CI.
  Locally everything runs on Chromium unless `PW_WEBKIT=1` is set. Screenshot
  comparisons run on Chromium.
- **The data workflow does not work yet:** QLever refuses GitHub's runners, and
  this was not worked around. The way to fix it is to read Geofabrik extracts
  with osmium in `data.yml`.
- **No data preload:** Safari ignored it and downloaded the files twice.
- **npm**, matching Statle. CI uses the current Node LTS.
- **Licence:** Apache 2.0 with NOTICE, as Statle; data under its own terms.
