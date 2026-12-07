# Proposals

Things worth changing in Statle's design. None is done: Statle is the reference,
so each would be a change to the kit, and to both games, for you to decide.

| Proposal                                                     | Why                                                                                                     |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| More country aliases ("UK", "USA", "Holland", "Ivory Coast") | Only Türkiye, Czechia and Slovakia have any, so "UK" finds nothing.                                     |
| A countdown to the next puzzle on the game-over screen       | The request asked for one, but Statle only says "New puzzle at local midnight".                         |
| Puzzle number in the share text                              | A date is written differently in each language; a number compares at a glance.                          |
| Load the statistics world map only when statistics open      | It is about 73 KB of the 280 KB first load.                                                             |
| Darker dimmed text, light badge and blue buttons             | Several miss the 4.5:1 contrast of WCAG AA. The accessibility test skips that rule for this reason.     |
| Make the suggestion list reachable by keyboard scrolling     | Mantine's dropdown is set to scroll without being focusable. Arrow keys still move through the options. |
| Name the picker a combobox                                   | Screen readers hear a text box with no hint that a list follows.                                        |
| Replace the emoji direction arrows with Tabler icons         | They look different on every system.                                                                    |
| Announce the outcome of each guess to screen readers         | Only the end of the game is announced. Trainle's first release read each hint aloud.                    |
| Close the on-screen keyboard after a guess                   | On phones it can cover the new clue.                                                                    |
| Follow the system's dark mode on the first visit             | Statle always starts light.                                                                             |
| Stop the guess row flashing before its reveal                | A new row shows complete for one frame before the blocks start filling.                                 |
