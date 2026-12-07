# Trainle against Statle

Compared on 7 December 2026: Statle `main` (739056b) and Trainle `main`, at
iPhone 13, Pixel 7 and desktop sizes, light and dark. Statle wins every
difference. "Kit" means `@joewdavies/minigame-kit`.

Status: **open** until the work lands, then **done** or **deferred** (with why).

## Stack, colour, type, spacing

| Area      | Statle                                                    | Trainle                              | Fix                                            | Status |
| --------- | --------------------------------------------------------- | ------------------------------------ | ---------------------------------------------- | ------ |
| Framework | React 18, Mantine 7                                       | Preact, no component library         | Move Trainle to Statle's stack                 | open   |
| Colours   | Mantine palette and scheme; primary blue                  | Own hex variables, darker blue       | Mantine theme plus kit tokens                  | open   |
| Dark mode | Light by default; saved in `mantine-color-scheme-value`   | Follows the system; own key          | Use Mantine's                                  | open   |
| Type      | Mantine system font stack and scale                       | Own stack and sizes                  | Mantine `Text` and `Title`                     | open   |
| Layout    | `#root` 680px, 1.5rem by 1rem padding, centred, 10px gaps | 520px, smaller padding               | Kit shell                                      | open   |

## Header and page text

| Area           | Statle                                                          | Trainle                                      | Fix                                       | Status |
| -------------- | --------------------------------------------------------------- | -------------------------------------------- | ----------------------------------------- | ------ |
| Items, order   | Help & About, Stats · logo · Language, Theme                    | Same four plus a row of links and mode tabs  | Kit header; remove the links and tabs     | open   |
| Icons          | Tabler, stroke 1.5, in `ActionIcon` `lg` `default`, tooltips    | `?`, emoji and text                          | Kit header                                | open   |
| Logo           | 28px image (light and dark) and `Title` order 2                 | Emoji and text                               | Trainle logo image in the same style      | open   |
| Language       | Menu: English, Español, Français, Deutsch                       | EN/ES toggle                                 | Kit menu; add French and German           | open   |
| Intro          | "Guess today's country!" and "New puzzle at local midnight"     | Neither on screen                            | Kit game layout                           | open   |
| Christmas      | 1 Dec to 6 Jan: hat, snow, snowflake icon, greeting, switch     | None                                         | Kit                                       | open   |
| Footer         | None                                                            | None                                         | Nothing to do                             | done   |

## Controls

| Area           | Statle                                                          | Trainle                       | Fix        | Status |
| -------------- | --------------------------------------------------------------- | ----------------------------- | ---------- | ------ |
| Buttons        | Mantine `Button` (filled, light, default, subtle)               | Own CSS                       | Mantine    | open   |
| Picker         | Mantine `Autocomplete` `md`, search icon, 200px dropdown        | Own combobox                  | Kit picker | open   |
| Matching       | Accent-free tokens, small typos, aliases, ISO code, 200 hits    | Prefix and substring          | Kit picker | open   |
| Country list   | 197 countries                                                   | About 240, with territories   | Kit list; Trainle keeps its own coordinates for distances | open |
| Aliases        | Türkiye, Czechia, Slovakia                                      | Many more ("UK", "USA")       | Kit's; see `PROPOSALS.md`                  | open |
| Dice           | Tabler die, 700ms spin, names flicker, blue toast               | Emoji, sets the name at once  | Kit picker | open   |
| Keyboard       | `/` focuses; Enter submits an exact name                        | `/`, arrows, Enter on a single suggestion | Kit picker | open |
| Mobile         | Keyboard stays as Mantine leaves it                             | Closes after a guess          | Kit picker | open   |
| Input errors   | Red toasts with title and message                               | Text under the input          | Toasts     | open   |

## Guesses, toasts, modals, motion

| Area          | Statle                                                              | Trainle                      | Fix                            | Status |
| ------------- | ------------------------------------------------------------------- | ---------------------------- | ------------------------------ | ------ |
| Guess table   | Header after first guess; 30px cells; 32px grey placeholders        | Similar, different cells     | Kit list                       | open   |
| Header word   | "Guess"                                                             | "Country"                    | Kit                            | open   |
| Distance      | `4 334km`                                                           | `4,334 km`                   | Kit format                     | open   |
| Correct row   | Green cells, halo, pop, bouncing party emoji                        | Green background             | Kit                            | open   |
| Row reveal    | 10 blocks fill over 1.1s                                            | None                         | Kit                            | open   |
| Row expand    | Click shows that country's statistics                               | None                         | Trainle has no per-country statistics: rows do not expand | open |
| Toasts        | Mantine notifications; "Nice job!" or "Game over, try again tomorrow!" | None                      | Kit                            | open   |
| Modals        | Mantine `Modal` with its transitions                                | Native dialog                | Kit                            | open   |
| Other motion  | Confetti, count-up stats, clue pop, auto-scroll to result           | Map layer fade only          | Kit                            | open   |
| Reduced motion| No confetti, snow, flicker or count-up                              | Layer fades off              | Kit                            | open   |
| First visit   | Nothing opens                                                       | How-to-play splash           | Remove                         | open   |
| How to play   | Inside "Help & About", with example rows, data sources, links       | Separate help and About      | Kit modal                      | open   |

## Game over and stats

| Area        | Statle                                                                  | Trainle                           | Fix              | Status |
| ----------- | ----------------------------------------------------------------------- | --------------------------------- | ---------------- | ------ |
| Position    | Above the clue card                                                     | Below the map                     | Kit result       | open   |
| Order       | Heading, flag (if won), "Country:" badge, Wikipedia, Share, reveal      | Heading, sentence, figures, fact, Share | Kit result | open   |
| Reveal      | Globe                                                                   | Labelled map below the heading    | Map in the globe's place; figures and fact in a "Factsheet" card | open |
| Countdown   | **None**: only "New puzzle at local midnight"                           | None                              | Do not add; see `PROPOSALS.md`             | open |
| Stats here  | **None**: stats are in the header modal                                 | None                              | Nothing to do    | done   |
| Stats modal | Four cards, world map, distribution, recent games, export/restore/reset | Four figures and distribution     | Kit stats        | open   |

## Share, storage, copy

| Area        | Statle                                                                      | Trainle                          | Fix                          | Status |
| ----------- | --------------------------------------------------------------------------- | -------------------------------- | ---------------------------- | ------ |
| Share text  | `Name (date) n/6 (best%)`, win-streak line, five squares and arrow per guess, URL; a loss is 6/6 | `Trainle #42 🚆 X/6`, one square per guess | Statle's format | open |
| Share flow  | Share sheet on phones, else clipboard and toast, else a modal with Copy     | Same idea, own UI                | Kit button                   | open   |
| History key | `statleHistory.v1` `{v:1, items}`                                           | `trainle:stats` (totals only)    | `trainleHistory.v1`, migrating the old totals where possible | open |
| Day keys    | `statle:daily:DATE:state` and `:finished`                                   | `trainle:daily:DATE`             | Statle's pattern, migrated   | open   |
| Settings    | `statle-lang`, `statle:christmas-decorations`                               | `trainle:language`, `trainle:theme`, `trainle:seen-help` | Statle's pattern, migrated | open |
| Copy        | Keys are the English sentence; four languages                               | Own dictionary, two languages    | Kit strings                  | open   |

## Accessibility, page, extras

| Area        | Statle                                             | Trainle                                | Fix                          | Status |
| ----------- | -------------------------------------------------- | -------------------------------------- | ---------------------------- | ------ |
| Picker role | Text box with a list (Mantine)                     | `combobox`                             | Kit picker                   | open   |
| Result      | Heading with `role="status"`; labelled section     | Focus moves to the heading             | Kit                          | open   |
| Page title  | `Statle — Guess today's country!`                  | `Trainle — guess the country from its railways` | Statle's pattern    | open   |
| Meta, icons | Full Open Graph, Twitter, JSON-LD, PNG favicons    | Partial                                | Statle's set                 | open   |
| Analytics   | GoatCounter                                        | None                                   | **Deferred**: Trainle's brief says no analytics or trackers | deferred |
| Support     | "Buy Me A Coffee" in Help & About                  | None                                   | Kit                          | open   |
| Offline     | Manifest only                                      | Service worker                         | Keep: not visible, and in Trainle's brief | done |
| Practice    | None                                               | Practice mode                          | Remove entirely              | open   |
