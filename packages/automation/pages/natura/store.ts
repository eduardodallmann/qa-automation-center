import { expect, type Page } from '@playwright/test';
export const cards = (page: Page) =>
  page
    .locator('[data-testid^="product-card-NATBRA-"]')
    .filter({ has: page.getByTestId('product-card-title') });
export const search = (page: Page) =>
  page.getByPlaceholder('o que está buscando hoje?').filter({ visible: true });
export async function openStore(page: Page) {
  const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
  if (response && [403, 429, 503].includes(response.status()))
    throw new Error(
      `BLOQUEIO_EXTERNO: site respondeu HTTP ${response.status()}`,
    );
  expect(response?.ok(), 'Resposta HTTP da página inicial').toBe(true);
  await expect(page).toHaveURL(/^https:\/\/www\.natura\.com\.br\//);
  const blocker = page
    .getByText(/access denied|verify you are human|captcha/i)
    .filter({ visible: true });
  if (await blocker.count())
    throw new Error(
      'BLOQUEIO_EXTERNO: desafio de acesso; sem tentativa de contorno',
    );
  const reject = page.getByRole('button', {
    name: /rejeitar todos|recusar cookies|somente necessários/i,
  });
  if (await reject.isVisible()) await reject.click();
  await expect(search(page)).toBeVisible();
}
export async function openPerfumeCategory(page: Page) {
  const header = page.locator('header');
  const perfume = header
    .getByRole('link', { name: /^perfumaria$/i })
    .filter({ visible: true });
  await perfume.hover();
  const submenu = header
    .getByRole('link', { name: /^alta perfumaria$/i })
    .filter({ visible: true });
  await expect(submenu).toBeVisible();
  await submenu.click();
  await expect(page).toHaveURL(/\/c\/perfumaria/);
  await expect(cards(page).first()).toBeVisible();
}
