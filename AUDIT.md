# Trainle against Statle

Compared on 7 December 2026: Statle `main` (739056b) and Trainle `main`, at
iPhone 13, Pixel 7 and desktop sizes, light and dark. Statle wins every
difference. "Kit" means `@joewdavies/minigame-kit`.

Status: **open** until the work lands, then **done** or **deferred** (with why).

## Stack, colour, type, spacing

| Area      | Statle                                                    | Trainle                        | Fix                            | Status |
| --------- | --------------------------------------------------------- | ------------------------------ | ------------------------------ | ------ |
| Framework | React 18, Mantine 7                                       | Preact, no component library   | Move Trainle to Statle's stack | done   |
| Colours   | Mantine palette and scheme; primary blue                  | Own hex variables, darker blue | Mantine theme plus kit tokens  | done   |
| Dark mode | Light by default; saved in `mantine-color-scheme-value`   | Follows the system; own key    | Use Mantine's                  | done   |
| Type      | Mantine system font stack and scale                       | Own stack and sizes            | Mantine `Text` and `Title`     | done   |
| Layout    | `#root` 680px, 1.5rem by 1rem padding, centred, 10px gaps | 520px, smaller padding         | Kit shell                      | done   |

## Header and page text

| Area         | Statle                                                       | Trainle                                     | Fix                                   | Status |
| ------------ | ------------------------------------------------------------ | ------------------------------------------- | ------------------------------------- | ------ |
| Items, order | Help & About, Stats · logo · Language, Theme                 | Same four plus a row of links and mode tabs | Kit header; remove the links and tabs | done   |
| Icons        | Tabler, stroke 1.5, in `ActionIcon` `lg` `default`, tooltips | `?`, emoji and text                         | Kit header                            | done   |
| Logo         | 28px image (light and dark) and `Title` order 2              | Emoji and text                              | Trainle logo image in the same style  | done   |
| Language     | Menu: English, Español, Français, Deutsch                    | EN/ES toggle                                | Kit menu; add French and German       | done   |
| Intro        | "Guess today's country!" and "New puzzle at local midnight"  | Neither on screen                           | Kit game layout                       | done   |
| Christmas    | 1 Dec to 6 Jan: hat, snow, snowflake icon, greeting, switch  | None                                        | Kit                                   | done   |
| Footer       | None                                                         | None                                        | Nothing to do                         | done   |

## Controls

| Area         | Statle                                                       | Trainle                                   | Fix                                                       | Status                      |
| ------------ | ------------------------------------------------------------ | ----------------------------------------- | --------------------------------------------------------- | --------------------------- |
| Buttons      | Mantine `Button` (filled, light, default, subtle)            | Own CSS                                   | Mantine                                                   | done                        |
| Picker       | Mantine `Autocomplete` `md`, search icon, 200px dropdown     | Own combobox                              | Kit picker                                                | done                        |
| Matching     | Accent-free tokens, small typos, aliases, ISO code, 200 hits | Prefix and substring                      | Kit picker                                                | done                        |
| Country list | 197 countries                                                | About 240, with territories               | Kit list; Trainle keeps its own coordinates for distances | done                        |
| Aliases      | Türkiye, Czechia, Slovakia                                   | Many more ("UK", "USA")                   | Kit's; see `PROPOSALS.md`                                 | done (more: `PROPOSALS.md`) |
| Dice         | Tabler die, 700ms spin, names flicker, blue toast            | Emoji, sets the name at once              | Kit picker                                                | done                        |
| Keyboard     | `/` focuses; Enter submits an exact name                     | `/`, arrows, Enter on a single suggestion | Kit picker                                                | done                        |
| Mobile       | Keyboard stays as Mantine leaves it                          | Closes after a guess                      | Kit picker                                                | done                        |
| Input errors | Red toasts with title and message                            | Text under the input                      | Toasts                                                    | done                        |

## Guesses, toasts, modals, motion

| Area           | Statle                                                                 | Trainle                  | Fix                                                       | Status                 |
| -------------- | ---------------------------------------------------------------------- | ------------------------ | --------------------------------------------------------- | ---------------------- |
| Guess table    | Header after first guess; 30px cells; 32px grey placeholders           | Similar, different cells | Kit list                                                  | done                   |
| Header word    | "Guess"                                                                | "Country"                | Kit                                                       | done                   |
| Distance       | `4 334km`                                                              | `4,334 km`               | Kit format                                                | done                   |
| Correct row    | Green cells, halo, pop, bouncing party emoji                           | Green background         | Kit                                                       | done                   |
| Row reveal     | 10 blocks fill over 1.1s                                               | None                     | Kit                                                       | done                   |
| Row expand     | Click shows that country's statistics                                  | None                     | Trainle has no per-country statistics: rows do not expand | done: rows do not open |
| Toasts         | Mantine notifications; "Nice job!" or "Game over, try again tomorrow!" | None                     | Kit                                                       | done                   |
| Modals         | Mantine `Modal` with its transitions                                   | Native dialog            | Kit                                                       | done                   |
| Other motion   | Confetti, count-up stats, clue pop, auto-scroll to result              | Map layer fade only      | Kit                                                       | done                   |
| Reduced motion | No confetti, snow, flicker or count-up                                 | Layer fades off          | Kit                                                       | done                   |
| First visit    | Nothing opens                                                          | How-to-play splash       | Remove                                                    | done                   |
| How to play    | Inside "Help & About", with example rows, data sources, links          | Separate help and About  | Kit modal                                                 | done                   |

## Game over and stats

| Area        | Statle                                                                  | Trainle                                 | Fix                                                              | Status                    |
| ----------- | ----------------------------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------- | ------------------------- |
| Position    | Above the clue card                                                     | Below the map                           | Kit result                                                       | done                      |
| Order       | Heading, flag (if won), "Country:" badge, Wikipedia, Share, reveal      | Heading, sentence, figures, fact, Share | Kit result                                                       | done                      |
| Reveal      | Globe                                                                   | Labelled map below the heading          | Map in the globe's place; figures and fact in a "Factsheet" card | done                      |
| Countdown   | **None**: only "New puzzle at local midnight"                           | None                                    | Do not add; see `PROPOSALS.md`                                   | deferred: Statle has none |
| Stats here  | **None**: stats are in the header modal                                 | None                                    | Nothing to do                                                    | done                      |
| Stats modal | Four cards, world map, distribution, recent games, export/restore/reset | Four figures and distribution           | Kit stats                                                        | done                      |

## Share, storage, copy

| Area        | Statle                                                                                           | Trainle                                                  | Fix                                                          | Status |
| ----------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------- | ------------------------------------------------------------ | ------ |
| Share text  | `Name (date) n/6 (best%)`, win-streak line, five squares and arrow per guess, URL; a loss is 6/6 | `Trainle #42 🚆 X/6`, one square per guess               | Statle's format                                              | done   |
| Share flow  | Share sheet on phones, else clipboard and toast, else a modal with Copy                          | Same idea, own UI                                        | Kit button                                                   | done   |
| History key | `statleHistory.v1` `{v:1, items}`                                                                | `trainle:stats` (totals only)                            | `trainleHistory.v1`, migrating the old totals where possible | done   |
| Day keys    | `statle:daily:DATE:state` and `:finished`                                                        | `trainle:daily:DATE`                                     | Statle's pattern, migrated                                   | done   |
| Settings    | `statle-lang`, `statle:christmas-decorations`                                                    | `trainle:language`, `trainle:theme`, `trainle:seen-help` | Statle's pattern, migrated                                   | done   |
| Copy        | Keys are the English sentence; four languages                                                    | Own dictionary, two languages                            | Kit strings                                                  | done   |

## Accessibility, page, extras

| Area        | Statle                                          | Trainle                                         | Fix                                                         | Status                |
| ----------- | ----------------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------- | --------------------- |
| Picker role | Text box with a list (Mantine)                  | `combobox`                                      | Kit picker                                                  | done                  |
| Result      | Heading with `role="status"`; labelled section  | Focus moves to the heading                      | Kit                                                         | done                  |
| Page title  | `Statle — Guess today's country!`               | `Trainle — guess the country from its railways` | Statle's pattern                                            | done                  |
| Meta, icons | Full Open Graph, Twitter, JSON-LD, PNG favicons | Partial                                         | Statle's set                                                | done                  |
| Analytics   | GoatCounter                                     | `trainle.goatcounter.com`                       | Statle's pattern                                            | done                  |
| Support     | "Buy Me A Coffee" in Help & About               | None                                            | Kit                                                         | done                  |
| Offline     | Manifest only                                   | Service worker                                  | Keep: not visible, and in Trainle's brief                   | done                  |
| Practice    | None                                            | Practice mode                                   | Remove entirely                                             | done                  |
