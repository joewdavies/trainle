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
- **Crimea** is drawn with Ukraine, following the UN and EU position. Otherwise
  boundaries are Natural Earth's default (de facto) view. Northern Cyprus and
  Somaliland are merged into Cyprus and Somalia.
- **Lakes and rivers.** Landlocked countries also get major rivers in the water
  layer, and smaller ones where there is next to no water, or their second clue
  would be empty.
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
- **City names** are Natural Earth's English and Spanish, with a short list of
  corrections in `config.yaml`. They were not all checked.
- **Coordinates** are delta-encoded integers, about a third of a simplification
  step apart.
- **Facts** were written by hand, kept to one sentence and chosen not to date.
  They are worth a proofread by someone who knows the country.

## Game

- **Distance** is between the centres of each country's largest part.
  **Direction** is the rhumb line and **proximity** `100 − km/20000`, as in
  Statle, with wrong guesses capped at 99 %. Unlike Statle, bordering countries
  are not shown as 1 km.
- **Share squares:** 🟩 correct, 🟨 85 % or more (within about 3,000 km), 🟥 the
  rest. The share format is the one in the brief rather than Statle's bars.
- **The capital stays hidden** at the "major cities" step and appears at the
  next, so that step always adds something.
- **Schedule** is recomputed in the browser from launch day; see the README for
  what a data change does to it. A saved game keeps its country.
- **Launch date** is 2026-12-07. Change `LAUNCH_DATE` in `src/constants.ts`
  before the first public share if the game launches later, and never after.
- **Practice** games are not saved, and never pick today's country.
- **Country names** are English and Spanish.
- **The view zooms out** when the capital, border or neighbours would fall
  outside the frame. It starts fitted to the railways, so size still gives
  nothing away, and a unit test checks that every wrong guess shows something
  new for every country.
- **On touch screens the input loses focus after a guess**, closing the keyboard
  so the new layer is visible.

## Technology

- **Preact**, not React and Mantine as in Statle, to stay far under the 100 KB
  budget (about 25 KB). The look follows Statle with plain CSS, with a darker
  blue for AA contrast.
- **Canvas for every map**, not SVG: one code path, and pinch-zoom only changes a
  transform.
- **System fonts**, no web fonts or third-party requests.
- **No analytics**, although Statle uses GoatCounter.
- **Browser tests** run the iPhone viewport on WebKit (Safari's engine) in CI.
  Locally everything runs on Chromium unless `PW_WEBKIT=1` is set.
- **The data workflow does not work yet:** QLever refuses GitHub's runners, and
  this was not worked around. The way to fix it is to read Geofabrik extracts
  with osmium in `data.yml`.
- **No data preload:** Safari ignored it and downloaded the files twice.
- **npm**, matching Statle. CI uses the current Node LTS.
- **Licence:** Apache 2.0 with NOTICE, as Statle; data under its own terms.
