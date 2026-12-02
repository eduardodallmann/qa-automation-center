import { test, expect } from '@playwright/test';
import {
  openStore,
  openPerfumeCategory,
  cards,
} from '../../pages/natura/store';
test(
  'Abrir detalhe de produto a partir de categoria',
  {
    tag: ['@id-natura-product-details', '@smoke', '@public-site', '@catalog'],
    annotation: [
      {
        type: 'description',
        description:
          'Abre categoria, seleciona produto observado e valida identidade e informação comercial sem comprar.',
      },
      { type: 'system', description: 'natura' },
      { type: 'suite', description: 'smoke' },
      { type: 'environments', description: 'natura-public' },
    ],
  },
  async ({ page }) => {
    await test.step('Abrir loja pública', () => openStore(page));
    await test.step('Navegar pelo menu de perfumaria', () =>
      openPerfumeCategory(page));
    let title = '';
    let productPath = '';
    await test.step('Selecionar primeiro card válido da listagem', async () => {
      const card = cards(page).filter({ visible: true }).first();
      title = (await card.getByTestId('product-card-title').innerText()).trim();
      expect(title).not.toBe('');
      const link = card
        .locator('a[href^="/p/"]')
        .filter({ visible: true })
        .first();
      productPath = (await link.getAttribute('href'))!.split('?')[0]!;
      await link.click();
      await expect(page).toHaveURL(
        new RegExp(productPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
      );
    });
    await test.step('Validar identidade, imagem e informação comercial', async () => {
      await expect(
        page.getByRole('heading', { level: 1 }).filter({ hasText: title }),
      ).toContainText(title);
      const image = page
        .getByRole('img', {
          name: new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'),
        })
        .filter({ visible: true })
        .first();
      await expect(image).toBeVisible();
      await expect(
        page
          .getByText(/R\$\s*[\d.]+,\d{2}|produto indisponível|avise-me/i)
          .filter({ visible: true })
          .first(),
      ).toBeVisible();
      const purchase = page
        .getByRole('button', { name: /adicionar à sacola|comprar/i })
        .filter({ visible: true });
      if (await purchase.count()) await expect(purchase.first()).toBeEnabled();
    });
  },
);
