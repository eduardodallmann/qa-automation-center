import { test, expect } from '@playwright/test';
import { openStore, search, cards } from '../../pages/natura/store';
test(
  'Buscar produtos da linha Kaiak',
  {
    tag: ['@id-natura-search', '@smoke', '@public-site', '@search'],
    annotation: [
      {
        type: 'description',
        description: 'Busca Kaiak e verifica produto relevante e navegável.',
      },
      { type: 'system', description: 'natura' },
      { type: 'suite', description: 'smoke' },
      { type: 'environments', description: 'natura-public' },
    ],
  },
  async ({ page }) => {
    await test.step('Abrir loja pública', () => openStore(page));
    await test.step('Buscar Kaiak pelo controle do site', async () => {
      await page.waitForLoadState('load');
      await expect(search(page)).toHaveAttribute(
        'aria-label',
        /^O que está buscando hoje\? Buscar\./i,
        { timeout: 25_000 },
      );
      await search(page).click();
      const dialog = page.getByRole('dialog', { name: 'buscar', exact: true });
      await expect(dialog).toBeVisible();
      const input = dialog
        .getByRole('textbox', { name: /Estou buscando por.*Digite/i })
        .filter({ visible: true });
      await input.fill('Kaiak');
      await expect(input).toHaveValue('Kaiak');
      await dialog.getByRole('button', { name: 'buscar', exact: true }).click();
      await expect(page).toHaveURL(/busca=Kaiak/i);
    });
    await test.step('Verificar resultado comercial relevante', async () => {
      const relevant = cards(page)
        .filter({
          has: page
            .getByTestId('product-card-title')
            .filter({ hasText: /Kaiak/i }),
        })
        .first();
      await expect(relevant).toBeVisible();
      await expect(relevant.getByTestId('product-card-title')).toContainText(
        /Kaiak/i,
      );
      await expect(
        relevant.locator('a[href^="/p/"]').filter({ visible: true }).first(),
      ).toBeVisible();
    });
  },
);
