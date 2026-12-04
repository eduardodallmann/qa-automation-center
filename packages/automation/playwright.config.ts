import { defineConfig } from '@playwright/test';
import { evidenceMode } from '../shared/src/contracts';
import { resolveEnvironment } from './environments';

const environment = resolveEnvironment(
  process.env.QA_ENVIRONMENT ?? 'lp-cadastro-qa',
  process.env.QA_BROWSER ?? 'chromium',
);

const mode = evidenceMode.parse(process.env.QA_EVIDENCE ?? 'standard');

const output = process.env.QA_OUTPUT ?? '.local-artifacts/current';
const complete = mode === 'complete' || mode === 'debug';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',

  workers: 1,
  retries: 0,
  timeout: 60_000,
  globalTimeout: 2_700_000,

  expect: {
    timeout: 12_000,
    toHaveScreenshot: {
      pathTemplate: '../../.local-artifacts/lp-visual/{arg}{ext}',
    },
  },

  outputDir: `../../${output}/raw`,

  reporter: [
    ['list'],
    ['json', { outputFile: `../../${output}/playwright.json` }],
    ['./reporters/results.ts'],
    ...(complete
      ? [
          [
            'html',
            { outputFolder: `../../${output}/report`, open: 'never' },
          ] as const,
        ]
      : []),
  ],

  use: {
    baseURL: environment.baseURL,
    browserName: 'chromium',

    // Janela visível na máquina; sem janela no GitHub Actions.
    headless: process.env.CI ? true : false,

    // Características consistentes do ambiente de teste
    viewport: {
      width: 1440,
      height: 900,
    },

    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',

    // Tempos de navegação
    navigationTimeout: 40_000,
    actionTimeout: 15_000,

    // Evidências
    video: mode === 'economic' ? 'off' : complete ? 'on' : 'retain-on-failure',

    screenshot:
      mode === 'economic' ? 'off' : complete ? 'on' : 'only-on-failure',

    trace: mode === 'economic' ? 'off' : complete ? 'on' : 'retain-on-failure',
  },

  projects: [
    {
      name: 'chromium',
    },
  ],
});
