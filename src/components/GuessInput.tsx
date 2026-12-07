import { useEffect, useRef, useState } from 'preact/hooks';
import { useText } from '../i18n';
import { matchCountry, searchCountries } from '../lib/search';
import type { GuessCountry } from '../lib/types';

type Props = {
  countries: GuessCountry[];
  guessed: string[];
  onGuess: (iso3: string) => void;
};

export function GuessInput({ countries, guessed, onGuess }: Props) {
  const { t, language } = useText();
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [problem, setProblem] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const options = open ? searchCountries(countries, value, language) : [];
  const expanded = options.length > 0;

  // "/" focuses the input, as in Statle.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === '/' && document.activeElement !== input.current) {
        event.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    list.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const submit = (country = matchCountry(countries, value)) => {
    if (!value.trim() && !country) return;
    if (!country) return setProblem(t.notFound);
    if (guessed.includes(country.iso3)) return setProblem(t.alreadyGuessed);
    setValue('');
    setProblem('');
    setOpen(false);
    // On a phone, close the keyboard so the new map layer can be seen.
    if (window.matchMedia('(pointer: coarse)').matches) input.current?.blur();
    onGuess(country.iso3);
  };

  const choose = (country: GuessCountry) => {
    setValue(country[language]);
    setOpen(false);
    setProblem('');
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!expanded) return setOpen(true);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const from = active < 0 && step < 0 ? 0 : active;
      setActive((from + step + options.length) % options.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const highlighted = expanded ? options[active] : undefined;
      // A single remaining suggestion is what the player means.
      submit(
        highlighted ??
          matchCountry(countries, value) ??
          (options.length === 1 ? options[0] : undefined),
      );
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  const roll = () => {
    const left = countries.filter((c) => !guessed.includes(c.iso3));
    const pick = left[Math.floor(Math.random() * left.length)];
    if (pick) choose(pick);
  };

  return (
    <form
      class="guess-form"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div class="combo">
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-label={t.country}
          aria-expanded={expanded}
          aria-controls="suggestions"
          aria-autocomplete="list"
          aria-activedescendant={
            expanded && active >= 0
              ? `option-${options[active]?.iso3}`
              : undefined
          }
          autocomplete="off"
          autocapitalize="off"
          spellcheck={false}
          enterKeyHint="go"
          placeholder={t.selectCountry}
          value={value}
          onInput={(event) => {
            setValue(event.currentTarget.value);
            setOpen(true);
            setActive(-1);
            setProblem('');
          }}
          onKeyDown={onKeyDown}
          onBlur={() => setOpen(false)}
        />
        <button
          type="button"
          class="dice"
          aria-label={t.roll}
          title={t.roll}
          onClick={roll}
        >
          🎲
        </button>
        <ul
          id="suggestions"
          ref={list}
          role="listbox"
          aria-label={t.suggestions}
          hidden={!expanded}
        >
          {options.map((country, i) => (
            <li
              key={country.iso3}
              id={`option-${country.iso3}`}
              role="option"
              aria-selected={i === active}
              // Keep focus (and the phone keyboard) while tapping.
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => choose(country)}
            >
              {country[language]}
            </li>
          ))}
        </ul>
      </div>
      <button type="submit" class="primary">
        {t.guess}
      </button>
      <p class="problem" role="alert">
        {problem}
      </p>
    </form>
  );
}
