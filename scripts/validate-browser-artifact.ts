import { chromium, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import {
  summarySchema,
  manifestSchema,
} from '../packages/shared/src/contracts';
const summary = summarySchema.parse(
  JSON.parse(
    readFileSync(
      '.local-artifacts/github-failure/qa-result-a1/summary.json',
      'utf8',
    ),
  ),
);
const manifest = manifestSchema.parse(
  JSON.parse(
    readFileSync(
      '.local-artifacts/github-failure/qa-failures-a1/manifest.json',
      'utf8',
    ),
  ),
);
const origin =
  process.env.QA_BROWSER_ORIGIN ??
  'https://eduardodallmann.github.io/qa-automation-center/';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));
try {
  // Test harness: somente /user é sintético; demais leituras usam a API pública real,
  // pelo fetch normal do browser, sem credencial. Não comprova PAT ou artifact CORS autenticado.
  await page.route('https://api.github.com/**', async (route) => {
    if (new URL(route.request().url()).pathname === '/user')
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ login: 'validacao-browser-sem-pat' }),
      });
    const headers = await route.request().allHeaders();
    delete headers.authorization;
    await route.continue({ headers });
  });
  const response = await page.goto(origin, { waitUntil: 'networkidle' });
  expect(response?.ok()).toBe(true);
  await expect(
    page.getByRole('heading', { name: 'Conecte seu repositório' }),
  ).toBeVisible();
  await page.getByLabel('Token pessoal do GitHub').fill('validation-fixture');
  await page.getByRole('button', { name: 'Testar e conectar' }).click();
  await expect(
    page.getByRole('heading', { name: 'Visão geral', exact: true }),
  ).toBeVisible();
  await page.goto(`${origin}#/runs/${summary.runId}/${summary.runAttempt}`);
  await expect(
    page.getByRole('heading', { name: `Execução #${summary.runId}` }),
  ).toBeVisible();
  await page
    .locator('input[type=file]')
    .setInputFiles('.local-artifacts/github-failure.zip');
  await expect(
    page.getByText(`ZIP validado: execução ${summary.runId}`, { exact: false }),
  ).toBeVisible();
  await page.getByRole('tab', { name: 'Screenshots', exact: true }).click();
  await expect(
    page.getByRole('img', {
      name: `Screenshot ${manifest.files.find((f) => f.kind === 'screenshot')!.relativePath}`,
    }),
  ).toBeVisible();
  await page.getByRole('tab', { name: 'Vídeos', exact: true }).click();
  await expect(page.locator('video')).toBeVisible();
  await expect
    .poll(() =>
      page.locator('video').evaluate((v: HTMLVideoElement) => v.readyState),
    )
    .toBeGreaterThan(0);
  await page.screenshot({
    path: '.local-artifacts/pages-real-artifact.png',
    fullPage: true,
  });
  await page.getByRole('tab', { name: 'Trace', exact: true }).click();
  await expect(
    page.getByRole('link', { name: 'Baixar arquivo' }),
  ).toBeVisible();
  expect(errors).toEqual([]);
  console.log(
    JSON.stringify({
      origin,
      browser: browser.version(),
      runId: summary.runId,
      attempt: summary.runAttempt,
      pagesHttp: response?.status(),
      screenshot: true,
      videoMetadata: true,
      traceDownload: true,
      errors,
      authentication:
        'Somente /user simulado no teste; API pública real sem token; PAT e download autenticado não validados.',
    }),
  );
} finally {
  await browser.close();
}
