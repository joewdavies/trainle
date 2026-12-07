import { MAX_GUESSES } from '../constants';
import { useText } from '../i18n';
import { feedback } from '../lib/feedback';
import type { Round } from '../lib/game';
import { ARROWS } from '../lib/geo';
import type { GuessCountry } from '../lib/types';

type Props = {
  round: Round;
  countries: Map<string, GuessCountry>;
};

export function GuessList({ round, countries }: Props) {
  const { t, language } = useText();
  const answer = countries.get(round.iso3)!;
  const slots = round.status === 'playing' ? MAX_GUESSES : round.guesses.length;

  return (
    <div class="guess-list">
      <div class="guess-header" aria-hidden="true">
        <span>{t.country}</span>
        <span>{t.distance}</span>
        <span>{t.direction}</span>
        <span>{t.proximity}</span>
      </div>
      <ol aria-label={t.guesses}>
        {Array.from({ length: slots }, (_, i) => {
          const guess = countries.get(round.guesses[i] ?? '');
          if (!guess) {
            return (
              <li
                key={i}
                class="empty"
                aria-label={t.guessNumber.replace('{n}', String(i + 1))}
              />
            );
          }
          const hint = feedback(guess, answer);
          return (
            <li key={i} class={hint.correct ? 'row correct' : 'row'}>
              <span class="name">{guess[language]}</span>
              <span>{hint.km.toLocaleString(language)} km</span>
              <span
                role="img"
                aria-label={
                  hint.correct ? t.correct : t.directions[hint.heading]
                }
              >
                {hint.correct ? '🎉' : ARROWS[hint.heading]}
              </span>
              <span>{hint.proximity}%</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
