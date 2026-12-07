import { useText } from '../i18n';
import { MAP_LAYERS } from '../lib/game';
import { currentStreak, loadStats } from '../lib/storage';
import { Dialog } from './Dialog';

export function HowToPlay({ onClose }: { onClose: () => void }) {
  const { t } = useText();
  return (
    <Dialog title={t.howTo} onClose={onClose}>
      <p>{t.help.intro}</p>
      <p>{t.help.highSpeed}</p>
      <p>{t.help.hints}</p>
      <ol>
        {MAP_LAYERS.slice(1).map((layer) => (
          <li key={layer}>{t.layers[layer]}</li>
        ))}
      </ol>
      <p>{t.help.squares}</p>
      <p>{t.help.zoom}</p>
      <p class="dim">{t.newAtMidnight}</p>
      <button type="button" class="primary wide" autofocus onClick={onClose}>
        {t.help.play}
      </button>
    </Dialog>
  );
}

export function Statistics({
  puzzle,
  onClose,
}: {
  puzzle: number;
  onClose: () => void;
}) {
  const { t } = useText();
  const stats = loadStats();
  const figures = [
    [t.stats.played, stats.played],
    [
      t.stats.winRate,
      stats.played ? Math.round((100 * stats.wins) / stats.played) : 0,
    ],
    [t.stats.streak, currentStreak(stats, puzzle)],
    [t.stats.maxStreak, stats.maxStreak],
  ] as const;
  const most = Math.max(1, ...stats.distribution);
  return (
    <Dialog title={t.statistics} onClose={onClose}>
      <dl class="figures">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <h3>{t.stats.distribution}</h3>
      <ol class="distribution">
        {stats.distribution.map((count, i) => (
          <li key={i}>
            <span>{i + 1}</span>
            <span
              class="bar"
              style={{ width: `${Math.max(8, (90 * count) / most)}%` }}
            >
              {count}
            </span>
          </li>
        ))}
      </ol>
      <p class="dim">{t.stats.practiceNote}</p>
    </Dialog>
  );
}

export function About({ onClose }: { onClose: () => void }) {
  const { t } = useText();
  return (
    <Dialog title={t.about} onClose={onClose}>
      <p>{t.aboutText.intro}</p>
      <p>{t.aboutText.credit}</p>
      <p>{t.aboutText.unaffiliated}</p>
      <p>{t.aboutText.borders}</p>
      <p>{t.aboutText.privacy}</p>
      <p>
        <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>
        {' · '}
        <a href="https://www.naturalearthdata.com/">Natural Earth</a>
        {' · '}
        <a href="https://github.com/joewdavies/trainle">{t.aboutText.source}</a>
      </p>
    </Dialog>
  );
}
