import { test, expect } from '@playwright/test';
test(
  'Fixture controlada de pipeline',
  { tag: '@id-pipeline-fixture' },
  async ({ page }, info) => {
    if (process.env.QA_FIXTURE === 'slow') test.setTimeout(360_000);
    await test.step('Renderizar página local controlada', async () => {
      await page.setContent(
        '<html lang="pt-BR"><h1>Fixture QA</h1><p>Sem requisição ao site público.</p></html>',
      );
      await expect(
        page.getByRole('heading', { name: 'Fixture QA' }),
      ).toBeVisible();
    });
    await test.step('Validar cenário controlado', async () => {
      console.log('Fixture determinística; sem credenciais.');
      if (process.env.QA_FIXTURE === 'slow')
        await page.waitForFunction(() => false, {}, { timeout: 300_000 });
      if (
        process.env.QA_FIXTURE === 'failure' ||
        (process.env.QA_FIXTURE === 'flaky' && info.retry === 0)
      )
        expect(
          'resultado observado',
          'Falha controlada para validar evidências',
        ).toBe('resultado esperado');
    });
  },
);
