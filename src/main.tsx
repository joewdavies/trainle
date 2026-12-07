import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GameProviders } from '@joewdavies/minigame-kit';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { game, history } from './game';
import { translations } from './i18n';
import { migrate } from './lib/migrate';
import './tokens.css';
import './app.css';

migrate(history);
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GameProviders config={game} translations={translations}>
      <App />
    </GameProviders>
  </StrictMode>,
);
