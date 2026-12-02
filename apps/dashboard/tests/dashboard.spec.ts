import { test, expect, type Page, type Browser } from '@playwright/test';
import { ZipWriter, Uint8ArrayWriter, Uint8ArrayReader } from '@zip.js/zip.js';
import { readFileSync, mkdirSync } from 'node:fs';
import {
  catalog,
  index,
  summary,
  run,
} from '../../../packages/shared/fixtures/data';
let zip: Buffer;
async function fixtureZip(browser: Browser) {
  mkdirSync('.local-artifacts/dashboard-fixture', { recursive: true });
  const context = await browser.newContext({
    recordVideo: {
      dir: '.local-artifacts/dashboard-fixture',
      size: { width: 320, height: 240 },
    },
  });
  const page = await context.newPage();
  await page.setContent(
    '<h1>Falha controlada QA</h1><p>Evidência real de fixture local</p>',
  );
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let n = 0;
        const frame = () => {
          if (n++ === 20) resolve();
          else requestAnimationFrame(frame);
        };
        frame();
      }),
  );
  const png = await page.screenshot();
  const video = page.video()!;
  await context.close();
  const webm = readFileSync(await video.path());
  const files = [
    {
      id: 'png',
      kind: 'screenshot',
      relativePath: 'failure.png',
      mimeType: 'image/png',
      sizeBytes: png.length,
      artifactRole: 'failures',
    },
    {
      id: 'webm',
      kind: 'video',
      relativePath: 'failure.webm',
      mimeType: 'video/webm',
      sizeBytes: webm.length,
      artifactRole: 'failures',
    },
    {
      id: 'log',
      kind: 'log',
      relativePath: 'log.txt',
      mimeType: 'text/plain',
      sizeBytes: Buffer.byteLength('Falha observada'),
      artifactRole: 'failures',
    },
  ];
  const writer = new ZipWriter(new Uint8ArrayWriter(), {
    useWebWorkers: false,
  });
  for (const [name, bytes] of [
    ['failure.png', png],
    ['failure.webm', webm],
    ['log.txt', Buffer.from('Falha observada')],
    [
      'manifest.json',
      Buffer.from(
        JSON.stringify({
          schemaVersion: 1,
          runId: '123',
          runAttempt: 1,
          files,
        }),
      ),
    ],
  ] as const)
    await writer.add(name, new Uint8ArrayReader(bytes));
  return Buffer.from(await writer.close());
}
test.beforeAll(async ({ browser }) => {
  zip = await fixtureZip(browser);
});
type MockState = {
  dispatches: unknown[];
  status: string;
  expired: boolean;
  cors: boolean;
  noCatalog: boolean;
  apiError: number;
  paginated: boolean;
};
async function mock(page: Page) {
  const state: MockState = {
    dispatches: [],
    status: 'completed',
    expired: false,
    cors: false,
    noCatalog: false,
    apiError: 0,
    paginated: false,
  };
  await page.route('https://api.github.com/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    const send = (
      body: unknown,
      status = 200,
      headers: Record<string, string> = {},
    ) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(body),
        headers,
      });
    if (req.headers().authorization === 'Bearer invalid') return send({}, 401);
    if (state.apiError) return send({}, state.apiError);
    if (p === '/user') return send({ login: 'qa-person' });
    if (p === '/repos/eduardodallmann/qa-automation-center')
      return send({ default_branch: 'main', private: false });
    if (p.endsWith('/dispatches')) {
      state.dispatches.push(req.postDataJSON());
      return send({ workflow_run_id: 123 });
    }
    if (p.endsWith('/cancel')) {
      state.status = 'completed';
      return send({}, 202);
    }
    if (p.endsWith('/rerun') || p.endsWith('/rerun-failed-jobs'))
      return send({}, 201);
    if (p.endsWith('/actions/workflows/run-tests.yml')) return send({ id: 1 });
    if (p.includes('/contents/')) {
      const file = p.split('/contents/')[1]!;
      if (state.noCatalog && file.includes('catalog')) return send({}, 404);
      if (state.paginated && file === 'indexes/2026/12.json')
        return send({
          encoding: 'base64',
          content: Buffer.from(
            JSON.stringify({
              ...index,
              pages: ['indexes/2026/12/page-2.json'],
            }),
          ).toString('base64'),
        });
      if (state.paginated && file === 'indexes/2026/12/page-2.json')
        return send({
          encoding: 'base64',
          content: Buffer.from(
            JSON.stringify({
              ...index,
              runs: [
                {
                  path: 'history/2026/12/02/456-1.json',
                  summary: { ...summary, runId: '456' },
                },
              ],
            }),
          ).toString('base64'),
        });
      const value = file.includes('catalog')
        ? catalog
        : file.includes('indexes')
          ? index
          : summary;
      return send({
        content: Buffer.from(JSON.stringify(value)).toString('base64'),
        encoding: 'base64',
      });
    }
    if (p.endsWith('/jobs'))
      return send({
        jobs: [
          {
            id: 1,
            name: 'tests',
            status: state.status,
            conclusion: state.status === 'completed' ? 'failure' : null,
            steps: [
              {
                number: 1,
                name: 'Executar seleção validada',
                status: state.status,
                conclusion: null,
              },
            ],
          },
        ],
      });
    if (p.endsWith('/artifacts'))
      return send({
        artifacts: [
          {
            id: 9,
            name: 'qa-failures-a1',
            size_in_bytes: zip.length,
            expired: state.expired,
            expires_at: '2026-12-17T17:00:00.000Z',
          },
        ],
      });
    if (p.endsWith('/zip')) {
      if (state.cors) return route.abort('failed');
      return route.fulfill({
        status: 200,
        contentType: 'application/zip',
        body: zip,
      });
    }
    if (p.includes('/attempts/'))
      return send({
        ...run,
        status: state.status,
        conclusion: state.status === 'completed' ? 'failure' : null,
      });
    if (p.endsWith('/runs'))
      return send({
        total_count: 1,
        workflow_runs: [
          {
            ...run,
            status: state.status,
            conclusion: state.status === 'completed' ? 'failure' : null,
          },
        ],
      });
    return send({}, 404);
  });
  return state;
}
async function login(page: Page, token = 'fixture-session') {
  await page.goto('/#/connect');
  await page.getByLabel('Token pessoal do GitHub').fill(token);
  await page.getByRole('button', { name: 'Testar e conectar' }).click();
  if (token !== 'invalid')
    await expect(
      page.getByRole('heading', { name: 'Visão geral', exact: true }),
    ).toBeVisible();
}
test('conecta, filtra catálogo, confirma dispatch e limpa sessão', async ({
  page,
}) => {
  const state = await mock(page);
  await login(page);
  await expect(
    page.getByRole('heading', { name: 'Visão geral' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Catálogo de testes' }).click();
  await expect(
    page.getByRole('heading', { name: 'Página inicial', exact: true }),
  ).toBeVisible();
  await page.getByLabel('Pesquisar testes').fill('natura-search');
  await expect(
    page.getByRole('heading', { name: 'Buscar Kaiak', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Página inicial', exact: true }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Executar', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page
    .getByRole('button', { name: 'Confirmar 1 teste(s)', exact: true })
    .click();
  await expect(page).toHaveURL(/#\/runs\/123\/1/);
  expect(state.dispatches).toHaveLength(1);
  expect(
    (state.dispatches[0] as { inputs: Record<string, string> }).inputs,
  ).toMatchObject({
    selection_type: 'test',
    selection_value: 'natura-search',
    catalog_sha: catalog.sourceSha,
  });
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Conecte seu repositório' }),
  ).toBeVisible();
  expect(
    await page.evaluate(() =>
      Object.values(localStorage).some((v) => v.includes('fixture-session')),
    ),
  ).toBe(false);
});
test('token inválido e falta de permissão têm mensagens claras', async ({
  page,
}) => {
  await mock(page);
  await login(page, 'invalid');
  await expect(page.getByRole('alert')).toContainText('Token inválido');
});
test('repo sem catálogo mostra diagnóstico sem dados fictícios', async ({
  page,
}) => {
  const state = await mock(page);
  state.noCatalog = true;
  await login(page);
  await page.getByRole('link', { name: 'Catálogo de testes' }).click();
  await expect(page.getByRole('alert')).toContainText('não encontrado');
});
test('grupo exige confirmação e dialog mantém foco', async ({ page }) => {
  await mock(page);
  await login(page);
  await page.getByRole('link', { name: 'Catálogo de testes' }).click();
  await page
    .getByRole('button', { name: 'Executar todos', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toContainText('3 teste(s)');
  await expect(
    page.getByRole('button', { name: 'Confirmar 3 teste(s)', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('ZIP de fixture real exibe screenshot, vídeo e log; ZIP errado falha', async ({
  page,
}) => {
  await mock(page);
  await login(page);
  await page.goto('/#/runs/123/1');
  await page.locator('input[type=file]').setInputFiles({
    name: 'qa-failures.zip',
    mimeType: 'application/zip',
    buffer: zip,
  });
  await expect(page.getByText('ZIP validado:', { exact: false })).toBeVisible();
  await page.getByRole('tab', { name: 'Screenshots', exact: true }).click();
  await expect(
    page.getByRole('img', { name: 'Screenshot failure.png' }),
  ).toBeVisible();
  await page.getByRole('tab', { name: 'Vídeos', exact: true }).click();
  await expect(page.locator('video')).toBeVisible();
  await expect
    .poll(() =>
      page.locator('video').evaluate((v: HTMLVideoElement) => v.readyState),
    )
    .toBeGreaterThan(0);
  await page.getByRole('tab', { name: 'Logs', exact: true }).click();
  await expect(page.locator('pre')).toContainText('Falha observada');
  await page.locator('input[type=file]').setInputFiles({
    name: 'invalid.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from('invalid'),
  });
  await expect(page.getByRole('alert')).toBeVisible();
});
test('CORS orienta importação e expiração preserva resumo', async ({
  page,
}) => {
  const state = await mock(page);
  state.cors = true;
  await login(page);
  await page.goto('/#/runs/123/1');
  await page.getByRole('button', { name: 'Carregar ZIP' }).click();
  await expect(page.getByRole('alert')).toContainText('CORS');
  state.expired = true;
  await page.getByRole('button', { name: 'Atualizar dados' }).click();
  await expect(
    page.getByText('Evidência expirada', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Resultado por teste' }),
  ).toBeVisible();
});
test('cancelamento solicitado aguarda Actions e rerun é explícito', async ({
  page,
}) => {
  const state = await mock(page);
  state.status = 'in_progress';
  await login(page);
  await page.goto('/#/runs/123/1');
  page.on('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Cancelar execução' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Execução finalizada' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Reexecutar tudo' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Reexecutar tudo' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Nova tentativa' }),
  ).toBeVisible();
});
test('histórico, deep link, teclado e layout sem overflow', async ({
  page,
}) => {
  await mock(page);
  await login(page);
  await page.goto('/#/history');
  await expect(
    page.getByRole('heading', { name: 'Histórico de qualidade' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: '#123 · tentativa 1' }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.keyboard.press('Tab');
  await expect(page.locator(':focus')).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Conecte seu repositório' }),
  ).toBeVisible();
});

test('histórico pagina o mês e mantém cada tentativa acessível', async ({
  page,
}) => {
  const state = await mock(page);
  state.paginated = true;
  await login(page);
  await page.getByRole('link', { name: 'Histórico', exact: true }).click();
  await page.getByLabel('Período').selectOption('2026/12');
  await expect(page.getByText('Página 1 de 2')).toBeVisible();
  await page.getByRole('button', { name: 'Próxima', exact: true }).click();
  await expect(
    page.getByRole('link', { name: '#456 · tentativa 1' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: '#123 · tentativa 1' }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Anterior', exact: true }).click();
  await expect(
    page.getByRole('link', { name: '#123 · tentativa 1' }),
  ).toBeVisible();
});
