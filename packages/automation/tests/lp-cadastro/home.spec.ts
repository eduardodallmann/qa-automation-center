import { test, expect } from '@playwright/test';

test(
  'LP de cadastro apresenta a proposta e o acesso ao cadastro',
  {
    tag: ['@id-lp-cadastro-home', '@smoke', '@public-site'],
    annotation: [
      {
        type: 'description',
        description:
          'Valida a abertura da landing page e o botão de cadastro, sem preencher ou enviar dados.',
      },
      { type: 'system', description: 'lp-cadastro' },
      { type: 'suite', description: 'smoke' },
      { type: 'environments', description: 'lp-cadastro-qa,lp-cadastro-prd' },
    ],
  },
  async ({ page, baseURL }) => {
    await test.step('Abrir a LP no ambiente selecionado', async () => {
      const response = await page.goto('/queroserconsultora', {
        waitUntil: 'domcontentloaded',
      });
      expect(response?.ok(), 'A landing page deve responder com sucesso').toBe(
        true,
      );
      expect(new URL(page.url()).origin).toBe(new URL(baseURL!).origin);
      await expect(page).toHaveURL(/\/queroserconsultora\/?(?:[?#].*)?$/);
    });
    await test.step('Verificar proposta e acesso ao cadastro', async () => {
      await expect(
        page.getByRole('heading', {
          name: /Consultoria de Beleza Natura e Avon: tem tudo a ver com você/i,
        }),
      ).toBeVisible();
      const registration = page.getByRole('button', {
        name: /^faça seu cadastro gratuito$/i,
      });
      await expect(registration).toBeVisible();
      await expect(registration).toBeEnabled();
    });
  },
);
