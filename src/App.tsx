import {
  Button,
  Center,
  Flex,
  Loader,
  Text,
  useComputedColorScheme,
} from '@mantine/core';
import {
  AnswerCard,
  ClueCard,
  CountryPicker,
  countries,
  EndDialog,
  GameLayout,
  GameResultSection,
  getCountryName,
  GuessList,
  Header,
  MoreDailyGames,
  ResultShare,
  StatsModal,
  todayKeyLocal,
  useDailyGame,
  useLanguage,
  type Country,
} from '@joewdavies/minigame-kit';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Factsheet } from './components/Factsheet';
import { Help } from './components/Help';
import { MAX_GUESSES } from './constants';
import { history } from './game';
import { useGameEvents } from './lib/analytics';
import { puzzleNumber } from './lib/daily';
import { loadCountry, loadGuessCountries, loadIndex } from './lib/data';
import {
  countryNamed,
  countryWithIso3,
  measureWith,
  toGuessView,
  type Places,
} from './lib/feedback';
import { visibleLayers } from './lib/game';
import { countryForPuzzle } from './lib/schedule';
import type { CountryData } from './lib/types';
import { RailMap } from './map/RailMap';

type Puzzle = {
  day: string;
  answer: Country;
  data: CountryData;
  places: Places;
};

async function loadPuzzle(): Promise<Puzzle> {
  const day = todayKeyLocal();
  const [index, list] = await Promise.all([loadIndex(), loadGuessCountries()]);
  const iso3 = countryForPuzzle(index, puzzleNumber(day));
  const answer = countryWithIso3(iso3);
  const entry = index.find((c) => c.iso3 === iso3);
  if (!answer || !entry) throw new Error(`Unknown country ${iso3}`);
  return {
    day,
    answer,
    data: await loadCountry(entry),
    places: new Map(list.map((c) => [c.iso3, c])),
  };
}

export function App() {
  const { t } = useLanguage();
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    document.title = `Trainle — ${t('Guess the country from its railways')}`;
  }, [t]);

  const load = useCallback(() => {
    loadPuzzle().then(setPuzzle, () => setFailed(true));
  }, []);
  useEffect(load, [load]);

  if (puzzle) return <Game {...puzzle} />;

  return (
    <Center mih="60vh">
      {failed ? (
        <Flex direction="column" align="center" gap={10} role="alert">
          <Text>{t('The map data could not be loaded.')}</Text>
          <Button
            onClick={() => {
              setFailed(false);
              load();
            }}
          >
            {t('Try again')}
          </Button>
        </Flex>
      ) : (
        <Loader aria-label={t('Loading…')} />
      )}
    </Center>
  );
}

function Game({ day, answer, data, places }: Puzzle) {
  const { t, language } = useLanguage();
  const theme = useComputedColorScheme('light');
  const {
    value,
    setValue,
    guesses,
    guessCount,
    guess,
    gameStatus,
    over,
    endRevealDone,
    finishReveal,
    resultRef,
    restoredFinished,
  } = useDailyGame({ answer, history, day });
  useGameEvents(gameStatus, guessCount);

  const slots = guesses.map((name) => {
    const country = countryNamed(name);
    return country ? toGuessView(country, answer, places, language) : null;
  });
  const measure = useMemo(() => measureWith(places), [places]);

  // The final guess adds no layer of its own: the result shows them all.
  const layers = useMemo(
    () => visibleLayers(over ? guessCount - 1 : guessCount, false),
    [over, guessCount],
  );
  const allLayers = useMemo(() => visibleLayers(MAX_GUESSES, true), []);
  const revealed = over && endRevealDone;
  const share = <ResultShare history={history} measure={measure} />;

  return (
    <GameLayout
      header={
        <Header
          help={<Help places={places} />}
          stats={<StatsModal service={history} />}
        />
      }
      prompt={t("Guess today's country!")}
      playing={!over}
      about={[
        t(
          'Trainle is a free daily geography game. Guess the mystery country from a map of its railways, in up to 6 tries.',
        ),
        t(
          'You start with the railways alone. Each wrong guess adds something to the map, such as rivers and lakes, cities or the border, and shows how far away you are and in which direction.',
        ),
        t('Everyone gets the same country, and a new one arrives at midnight.'),
      ]}
    >
      {revealed ? (
        <>
          <GameResultSection ref={resultRef} gameStatus={gameStatus}>
            <AnswerCard
              answer={{
                code: answer.code,
                name: answer.name,
                label: getCountryName(answer, language),
              }}
              gameStatus={gameStatus}
              guessCount={guessCount}
              share={share}
            />
            <div className="rail-map-answer">
              <RailMap data={data} layers={allLayers} revealed theme={theme} />
            </div>
          </GameResultSection>
          <Factsheet data={data} />
          <MoreDailyGames />
        </>
      ) : (
        <ClueCard
          title={t('Clues')}
          badge={`${Math.min(guessCount + 1, MAX_GUESSES)} / ${MAX_GUESSES}`}
        >
          <RailMap data={data} layers={layers} revealed={false} theme={theme} />
        </ClueCard>
      )}

      {!over && (
        <CountryPicker
          countries={countries}
          value={value}
          setValue={setValue}
          guesses={guesses}
          onGuess={guess}
          onScreenKeyboard
        />
      )}

      <GuessList
        // Drawn anew below the result: pushed down, it counts as a layout shift.
        key={String(revealed)}
        slots={slots}
        guessCount={guessCount}
        gameStatus={gameStatus}
        endRevealDone={endRevealDone}
        onFinalRevealDone={finishReveal}
      />

      <EndDialog
        gameStatus={gameStatus}
        ready={revealed && !restoredFinished}
        resultRef={resultRef}
        headline={getCountryName(answer, language)}
        flag={answer.code}
        score={`${guessCount}/${MAX_GUESSES}`}
        share={share}
      />
    </GameLayout>
  );
}
