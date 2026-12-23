import { Anchor, Text } from '@mantine/core';
import {
  countries,
  HelpAbout,
  HowToPlay,
  useLanguage,
} from '@joewdavies/minigame-kit';
import { toGuessView, type Places } from '../lib/feedback';

/** The same three example countries as Statle. */
const [FAR, NEAR, TARGET] = [140, 142, 25];

export function Help({ places }: { places: Places }) {
  const { t, language } = useLanguage();
  const view = (index: number) =>
    toGuessView(countries[index]!, countries[TARGET]!, places, language);

  return (
    <HelpAbout
      rules={
        <HowToPlay
          intro={[
            t('Guess the country in 6 guesses.'),
            t('Each guess must be a valid country or territory.'),
            t(
              'You only see the railways of the mystery country. Thick coloured lines are high-speed railways.',
            ),
            t(
              'After each guess, the map gains a layer, and you get feedback on distance, direction and proximity to the target.',
            ),
          ]}
          examples={[view(FAR), view(NEAR), view(TARGET)]}
        />
      }
      about={<About />}
      credits="by Joseph Davies"
    />
  );
}

// The notices the elevation data's licences require, word for word.
// https://github.com/tilezen/joerd/blob/master/docs/attribution.md
const TERRAIN = [
  'ArcticDEM terrain data DEM(s) were created from DigitalGlobe, Inc., imagery and funded under National Science Foundation awards 1043681, 1559691, and 1542736',
  'Australia terrain data © Commonwealth of Australia (Geoscience Australia) 2017',
  'Austria terrain data © offene Daten Österreichs – Digitales Geländemodell (DGM) Österreich',
  'Canada terrain data contains information licensed under the Open Government Licence – Canada',
  'Europe terrain data produced using Copernicus data and information funded by the European Union - EU-DEM layers',
  'Global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration',
  'Mexico terrain data source: INEGI, Continental relief, 2016',
  'New Zealand terrain data Copyright 2011 Crown copyright (c) Land Information New Zealand and the New Zealand Government (All rights reserved)',
  'Norway terrain data © Kartverket',
  'United Kingdom terrain data © Environment Agency copyright and/or database right 2015. All rights reserved',
  'United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey',
];

function About() {
  const { t } = useLanguage();
  return (
    <>
      <Text size="sm">
        {t('Inspired by ')}
        <Anchor href="https://www.nytimes.com/games/wordle/index.html">
          Wordle
        </Anchor>{' '}
        {t('and')}{' '}
        <Anchor href="https://worldle.teuteuf.fr/">Worldle by Teuteuf</Anchor>
      </Text>
      <Text size="sm">
        {t(
          'Railways © OpenStreetMap contributors (ODbL). Boundaries and places: Natural Earth.',
        )}{' '}
        <Anchor href="https://www.openstreetmap.org/copyright">
          OpenStreetMap
        </Anchor>
        {' · '}
        <Anchor href="https://www.naturalearthdata.com/">Natural Earth</Anchor>
      </Text>
      <Text size="sm">
        {t('Hillshade: ')}
        <Anchor href="https://registry.opendata.aws/terrain-tiles/">
          Terrain Tiles
        </Anchor>
      </Text>
      <Text className="notices" size="sm" ta="left" component="ul" lang="en">
        {TERRAIN.map((notice) => (
          <li key={notice}>{notice}.</li>
        ))}
      </Text>
      <Text size="sm">
        {t(
          'Not affiliated with the Melbourne train-station game at trainle.fun.',
        )}
      </Text>
      <Text size="sm">
        {t('Borders shown do not imply any position on disputed territories.')}
      </Text>
      <Text size="sm">
        {t(
          'This site uses GoatCounter, a privacy-friendly analytics tool. It does not use cookies or collect personal data. It only collects anonymised usage statistics to understand overall traffic patterns. Your results stay in this browser.',
        )}
      </Text>
    </>
  );
}
