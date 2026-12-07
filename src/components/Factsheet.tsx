import {
  IconBolt,
  IconChristmasTree,
  IconInfoCircle,
  IconSleigh,
  IconSnowman,
  IconTrain,
} from '@tabler/icons-react';
import {
  ClueCard,
  ClueRow,
  formatDistanceKm,
  useChristmas,
  useLanguage,
} from '@joewdavies/minigame-kit';
import type { CountryData } from '../lib/types';

/** The end-of-game figures and fact. */
export function Factsheet({ data }: { data: CountryData }) {
  const { t, language } = useLanguage();
  const { christmas } = useChristmas();
  const [Rail, Fast, Fact] = christmas
    ? [IconChristmasTree, IconSnowman, IconSleigh]
    : [IconTrain, IconBolt, IconInfoCircle];
  const length = (km: number) =>
    km ? `${formatDistanceKm(km, language)} km` : t('none');

  return (
    <ClueCard title={t('Factsheet')}>
      <ClueRow icon={<Rail size={20} />} label={t('Railway lines')}>
        {length(data.lengthKm)}
      </ClueRow>
      <ClueRow icon={<Fast size={20} />} label={t('High-speed')}>
        {length(data.highSpeedKm)}
      </ClueRow>
      {data.fact && (
        <ClueRow icon={<Fact size={20} />} label={t('Fact')}>
          {data.fact[language]}
        </ClueRow>
      )}
    </ClueCard>
  );
}
