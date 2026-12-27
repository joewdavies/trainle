import {
  createHistoryService,
  type GameConfig,
} from '@joewdavies/minigame-kit';
import { LAUNCH_DATE, MAX_GUESSES } from './constants';

export const game: GameConfig = {
  id: 'trainle',
  name: 'Trainle',
  byline: 'by Joseph Davies',
  maxGuesses: MAX_GUESSES,
  firstPuzzle: LAUNCH_DATE,
  url: 'https://joewdavies.github.io/trainle',
  repoUrl: 'https://github.com/joewdavies/trainle',
  logo: {
    light: './img/trainle-icon.png',
    dark: './img/trainle-icon-darkmode.png',
  },
};

// Stored under "trainleHistory.v1".
export const history = createHistoryService('trainle', 'Trainle');
