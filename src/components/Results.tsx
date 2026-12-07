import { useEffect, useRef, useState } from 'preact/hooks';
import { useText } from '../i18n';
import type { CountryData } from '../lib/types';

type Props = {
  data: CountryData;
  won: boolean;
  share: string;
  onAnother?: () => void;
};

export function Results({ data, won, share, onAnother }: Props) {
  const { t, language } = useText();
  const [message, setMessage] = useState<'' | 'copied' | 'manual'>('');
  const heading = useRef<HTMLHeadingElement>(null);

  // The input is gone: move keyboard and screen readers to the result, without
  // scrolling the map out of view.
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  const km = (value: number) =>
    value ? `${value.toLocaleString(language)} km` : t.none;

  const onShare = async () => {
    const mobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    if (mobile && typeof navigator.share === 'function') {
      try {
        await navigator.share({ text: share });
        return;
      } catch (error) {
        if ((error as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(share);
      setMessage('copied');
    } catch {
      setMessage('manual');
    }
  };

  return (
    <section class="results" aria-labelledby="result-title">
      <h2
        id="result-title"
        ref={heading}
        tabIndex={-1}
        class={won ? 'won' : 'lost'}
      >
        {won ? `🎉 ${t.won}` : t.lost}
      </h2>
      <p>
        {t.answer} <strong data-testid="answer">{data.name[language]}</strong>
      </p>
      <dl class="figures">
        <div>
          <dt>{t.railLength}</dt>
          <dd>{km(data.lengthKm)}</dd>
        </div>
        <div>
          <dt>{t.highSpeedLength}</dt>
          <dd>{km(data.highSpeedKm)}</dd>
        </div>
      </dl>
      {data.fact && <p class="fact">{data.fact[language]}</p>}
      <div class="actions">
        <button type="button" class="primary" onClick={onShare}>
          {t.share}
        </button>
        {onAnother && (
          <button type="button" onClick={onAnother}>
            {t.playAnother}
          </button>
        )}
      </div>
      <p role="status">{message === 'copied' ? t.copied : ''}</p>
      {message === 'manual' && (
        <textarea
          aria-label={t.copyThis}
          readOnly
          rows={3}
          value={share}
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </section>
  );
}
