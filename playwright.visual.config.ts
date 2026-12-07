import { defineConfig } from '@playwright/test';
import { visualConfig } from '@joewdavies/minigame-kit/playwright';

export default defineConfig(visualConfig({ port: 4318, path: '/trainle/' }));
