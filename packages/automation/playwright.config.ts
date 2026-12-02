import { defineConfig } from '@playwright/test';
import { evidenceMode } from '../shared/src/contracts';
import { resolveEnvironment } from './environments';
const environment = resolveEnvironment(
  process.env.QA_ENVIRONMENT ?? 'natura-public',
  process.env.QA_BROWSER ?? 'chromium',
);
const mode = evidenceMode.parse(process.env.QA_EVIDENCE ?? 'standard');
const output = process.env.QA_OUTPUT ?? '.local-artifacts/current';
const complete = mode === 'complete' || mode === 'debug';
export default defineConfig({
  testDir: process.env.QA_FIXTURE ? './fixtures' : './tests',
  testMatch: process.env.QA_FIXTURE ? 'pipeline.spec.ts' : '**/*.spec.ts',
  workers: 1,
  retries: process.env.QA_FIXTURE === 'flaky' ? 1 : 0,
  timeout: 60_000,
  globalTimeout: 600_000,
  expect: { timeout: 12_000 },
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
    viewport: { width: 1440, height: 900 },
    locale: 'pt-BR',
    navigationTimeout: 40_000,
    video: mode === 'economic' ? 'off' : complete ? 'on' : 'retain-on-failure',
    screenshot:
      mode === 'economic' ? 'off' : complete ? 'on' : 'only-on-failure',
    trace: mode === 'economic' ? 'off' : complete ? 'on' : 'retain-on-failure',
  },
  projects: [{ name: 'chromium' }],
});
