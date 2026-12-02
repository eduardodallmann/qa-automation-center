import { test, expect } from '@playwright/test';
import { openStore, search } from '../../pages/natura/store';
test(
  'Página inicial e navegação principal',
  {
    tag: ['@id-natura-home', '@smoke', '@public-site'],
    annotation: [
      {
        type: 'description',
        description:
          'Confirma identidade, busca e categoria no cabeçalho público.',
      },
      { type: 'system', description: 'natura' },
      { type: 'suite', description: 'smoke' },
      { type: 'environments', description: 'natura-public' },
    ],
  },
  async ({ page }) => {
    await test.step('Abrir loja pública e tratar cookies', () =>
      openStore(page));
    await test.step('Verificar identidade e navegação', async () => {
      await expect(
        page.locator('header').getByRole('link', { name: /logotipo Natura/i }),
      ).toBeVisible();
      await expect(search(page)).toBeVisible();
      const category = page
        .locator('header')
        .getByRole('link', { name: /^perfumaria$/i })
        .filter({ visible: true });
      await expect(category).toBeVisible();
      await expect(category).toHaveAttribute('href', /^\/c\/perfumaria/);
    });
  },
);
