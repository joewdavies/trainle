import { useEffect, useLayoutEffect, useMemo, useState } from 'preact/hooks';
import { GuessInput } from './components/GuessInput';
import { GuessList } from './components/GuessList';
import { About, HowToPlay, Statistics } from './components/Modals';
import { Results } from './components/Results';
import { initialLanguage, LanguageContext, strings } from './i18n';
import { loadCountry, loadGuessCountries, loadIndex } from './lib/data';
import { dateKey, msUntilMidnight, puzzleNumber } from './lib/daily';
import { feedback } from './lib/feedback';
import { addGuess, newRound, visibleLayers, type Round } from './lib/game';
import { countryForPuzzle } from './lib/schedule';
import { shareText } from './lib/share';
import { loadRound, read, recordResult, saveRound, write } from './lib/storage';
import type { CountryData, GuessCountry, IndexEntry } from './lib/types';
import { RailMap } from './map/RailMap';

type Theme = 'light' | 'dark';
type Modal = 'help' | 'stats' | 'about' | null;
type World = { index: IndexEntry[]; countries: Map<string, GuessCountry> };

function initialTheme(): Theme {
  const saved = read('trainle:theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

export function App() {
  const [language, setLanguage] = useState(initialLanguage);
  const [theme, setTheme] = useState(initialTheme);
  const [today] = useState(() => dateKey());
  const puzzle = puzzleNumber(today);
  const [world, setWorld] = useState<World | null>(null);
  const [daily, setDaily] = useState<Round | null>(null);
  const [practice, setPractice] = useState<Round | null>(null);
  const [mode, setMode] = useState<'daily' | 'practice'>('daily');
  const [data, setData] = useState<CountryData | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [modal, setModal] = useState<Modal>(() =>
    read('trainle:seen-help') ? null : 'help',
  );
  const t = strings[language];
  const round = mode === 'daily' ? daily : practice;

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = language;
  }, [theme, language]);

  // A new puzzle at local midnight, also after the phone was asleep.
  useEffect(() => {
    const refresh = () => {
      if (dateKey() !== today) window.location.reload();
    };
    const timer = window.setTimeout(refresh, msUntilMidnight() + 1000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [today]);

  useEffect(() => {
    setFailed(false);
    Promise.all([loadIndex(), loadGuessCountries()])
      .then(([index, list]) => {
        const countries = new Map(list.map((c) => [c.iso3, c]));
        setWorld({ index, countries });
        const saved = loadRound(today);
        // A started game keeps its country even if the data changes.
        const usable =
          saved &&
          index.some((c) => c.iso3 === saved.iso3) &&
          saved.guesses.every((g) => countries.has(g));
        setDaily(usable ? saved : newRound(countryForPuzzle(index, puzzle)));
      })
      .catch(() => setFailed(true));
  }, [attempt]);

  useEffect(() => {
    const entry = world?.index.find((c) => c.iso3 === round?.iso3);
    if (!entry) return;
    let current = true;
    setFailed(false);
    loadCountry(entry)
      .then((loaded) => {
        if (current) setData(loaded);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [world, round?.iso3, attempt]);

  const countryList = useMemo(
    () => (world ? [...world.countries.values()] : []),
    [world],
  );

  const startPractice = () => {
    if (!world) return;
    // Never today's country, which would spoil the daily game.
    const avoid = new Set([daily?.iso3, practice?.iso3]);
    const pool = world.index.filter((c) => !avoid.has(c.iso3));
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (!pick) return;
    setPractice(newRound(pick.iso3));
    setMode('practice');
  };

  const guess = (iso3: string) => {
    if (!round) return;
    const next = addGuess(round, iso3);
    if (next === round) return;
    if (mode === 'practice') {
      setPractice(next);
      return;
    }
    setDaily(next);
    saveRound(today, next);
    if (next.status !== 'playing') {
      recordResult(puzzle, next.status === 'won', next.guesses.length);
    }
  };

  const ready =
    world && round && data && data.iso3 === round.iso3
      ? { world, round, data }
      : null;
  const done = ready !== null && ready.round.status !== 'playing';
  const layers = round ? visibleLayers(round) : [];

  const hints = ready
    ? ready.round.guesses.map((g) =>
        feedback(
          ready.world.countries.get(g)!,
          ready.world.countries.get(ready.round.iso3)!,
        ),
      )
    : [];

  // Spoken summary of the latest guess for screen readers.
  let announcement = '';
  const hint = hints.at(-1);
  if (ready && hint) {
    const name = ready.world.countries.get(ready.round.guesses.at(-1)!)![
      language
    ];
    announcement = hint.correct
      ? `${name}: ${t.correct}`
      : `${name}: ${hint.km} km, ${t.directions[hint.heading]}, ${hint.proximity}%. ` +
        t.layerAdded.replace('{layer}', t.layers[layers.at(-1)!]);
  }

  const toggleLanguage = () => {
    const next = language === 'en' ? 'es' : 'en';
    write('trainle:language', next);
    setLanguage(next);
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    write('trainle:theme', next);
    setTheme(next);
  };

  return (
    <LanguageContext.Provider value={language}>
      <div class={done ? 'app finished' : 'app'}>
        <header class="top">
          <div class="bar-row">
            <div class="side">
              <button
                type="button"
                class="icon"
                aria-label={t.howTo}
                title={t.howTo}
                onClick={() => setModal('help')}
              >
                ?
              </button>
              <button
                type="button"
                class="icon"
                aria-label={t.statistics}
                title={t.statistics}
                onClick={() => setModal('stats')}
              >
                📊
              </button>
            </div>
            <h1>
              <span aria-hidden="true">🚆 </span>TRAINLE
            </h1>
            <div class="side end">
              <button
                type="button"
                class="icon"
                aria-label={t.switchLanguage}
                title={t.switchLanguage}
                onClick={toggleLanguage}
              >
                {language === 'en' ? 'ES' : 'EN'}
              </button>
              <button
                type="button"
                class="icon"
                aria-label={t.toggleTheme}
                title={t.toggleTheme}
                aria-pressed={theme === 'dark'}
                onClick={toggleTheme}
              >
                {theme === 'dark' ? '☀️' : '🌙'}
              </button>
            </div>
          </div>
          <nav>
            <a href="https://joewdavies.github.io/">{t.games}</a>
            <a href="https://joewdavies.github.io/statle/">{t.statle}</a>
            <button
              type="button"
              class="link"
              onClick={() => setModal('about')}
            >
              {t.about}
            </button>
            <span class="modes" role="group">
              <button
                type="button"
                aria-pressed={mode === 'daily'}
                onClick={() => setMode('daily')}
              >
                {t.daily} #{puzzle}
              </button>
              <button
                type="button"
                aria-pressed={mode === 'practice'}
                onClick={() =>
                  practice ? setMode('practice') : startPractice()
                }
              >
                {t.practice}
              </button>
            </span>
          </nav>
        </header>

        <main>
          <p class="visually-hidden">{t.tagline}</p>
          {failed ? (
            <div class="notice" role="alert">
              <p>{t.loadError}</p>
              <button type="button" onClick={() => setAttempt(attempt + 1)}>
                {t.retry}
              </button>
            </div>
          ) : !ready ? (
            <div class="notice" role="status">
              {t.loading}
            </div>
          ) : (
            <>
              <RailMap
                key={mode}
                data={ready.data}
                layers={layers}
                revealed={done}
                theme={theme}
              />
              {done ? (
                <Results
                  key={`${mode}-${ready.round.iso3}`}
                  data={ready.data}
                  won={ready.round.status === 'won'}
                  share={shareText(
                    mode === 'daily' ? puzzle : null,
                    hints.map((h) => h.proximity),
                    ready.round.status === 'won',
                  )}
                  onAnother={mode === 'practice' ? startPractice : undefined}
                />
              ) : (
                <GuessInput
                  key={`${mode}-${ready.round.iso3}`}
                  countries={countryList}
                  guessed={ready.round.guesses}
                  onGuess={guess}
                />
              )}
              <GuessList
                round={ready.round}
                countries={ready.world.countries}
              />
              <p class="visually-hidden" aria-live="polite">
                {announcement}
              </p>
            </>
          )}
        </main>

        {modal === 'help' && (
          <HowToPlay
            onClose={() => {
              write('trainle:seen-help', true);
              setModal(null);
            }}
          />
        )}
        {modal === 'stats' && (
          <Statistics puzzle={puzzle} onClose={() => setModal(null)} />
        )}
        {modal === 'about' && <About onClose={() => setModal(null)} />}
      </div>
    </LanguageContext.Provider>
  );
}
