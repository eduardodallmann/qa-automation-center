import { expect, type Locator, type Page } from '@playwright/test';
import type { Evidencia } from '../../support/autocadastro/evidencia';

const visibleError =
  /algo deu errado|algo sali[oó] mal|something went wrong|erro inesperado|problema t[eé]cnico inesperado/i;

const normalize = (value: string) =>
  value.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();

export class CadastroBase {
  constructor(
    readonly page: Page,
    readonly evidence: Evidencia,
  ) {}

  route() {
    return new URL(this.page.url()).pathname.replace(/^\//, '');
  }

  field(name: string) {
    return this.page.locator(`input[name="${name}"]`).filter({ visible: true });
  }

  continueButton() {
    return this.page
      .getByRole('button', {
        name: /^\s*(continuar(?! no whatsapp).*|avançar)\s*$/i,
      })
      .filter({ visible: true })
      .last();
  }

  otpInput() {
    return this.page
      .getByRole('textbox', { name: /verification input/i })
      .last();
  }

  /** Espera o sinal e interrompe cedo se a tela mostrar erro genérico. */
  async waitFor(
    signal: () => Promise<boolean>,
    description: string,
    timeout = 60_000,
  ) {
    await expect
      .poll(
        async () => {
          const errors = await this.page
            .getByText(visibleError)
            .filter({ visible: true })
            .count();
          if (errors) return 'erro';
          return (await signal().catch(() => false)) ? 'ok' : 'aguardando';
        },
        { message: description, timeout },
      )
      .not.toBe('aguardando');
    expect(
      await this.page.getByText(visibleError).filter({ visible: true }).count(),
      `Mensagem de erro na tela: ${description}`,
    ).toBe(0);
  }

  /** Assinatura da tela, para detectar troca de etapa na mesma URL. */
  private async screen() {
    return this.page.evaluate(() => {
      const visible = (e: Element) => e.getClientRects().length > 0;
      return JSON.stringify(
        [...document.querySelectorAll('h1,h2,h3,h4,input,[role=combobox]')]
          .filter(visible)
          .map((e) => e.getAttribute('name') ?? e.textContent?.trim()),
      );
    });
  }

  async advance(step: string, timeout = 60_000) {
    const button = this.continueButton();
    await expect(button).toBeEnabled({ timeout: 30_000 });
    await this.evidence(`${step}-preenchido`);
    const before = { route: this.route(), screen: await this.screen() };
    await button.click();
    await this.waitFor(
      async () =>
        this.route() !== before.route ||
        (await this.screen()) !== before.screen,
      `próxima tela após ${step}`,
      timeout,
    );
  }

  async fill(input: Locator, value: string) {
    const target = input.first();
    await expect(target).toBeVisible({ timeout: 30_000 });
    // A hidratação pode limpar o campo; repete o preenchimento até persistir.
    await expect(async () => {
      await target.fill('');
      await target.pressSequentially(value, { delay: 40 });
      await target.press('Tab');
      expect(normalize(await target.inputValue())).toContain(normalize(value));
    }).toPass({ timeout: 30_000 });
  }

  /** Escolhe a primeira opção de cada lista, na ordem em que habilitam. */
  async chooseFirstOptions(expected: number) {
    const lists = this.page.getByRole('combobox').filter({ visible: true });
    await expect(lists).toHaveCount(expected, { timeout: 30_000 });
    for (let i = 0; i < expected; i++) {
      const list = lists.nth(i);
      await expect(list).toBeEnabled({ timeout: 30_000 });
      // Em alguns países clicar só no campo não abre a lista.
      const arrow = list
        .locator('xpath=..')
        .getByRole('button', { name: 'Open', exact: true });
      if (await arrow.isVisible()) await arrow.click();
      else await list.click();
      const option = this.page
        .getByRole('option')
        .filter({ visible: true })
        .first();
      await expect(option).toBeVisible();
      await option.click();
      await expect(
        this.page.getByRole('listbox').filter({ visible: true }),
      ).toHaveCount(0);
    }
  }
}
