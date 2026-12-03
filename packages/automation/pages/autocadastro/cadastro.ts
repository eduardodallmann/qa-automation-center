import { expect, test, type Page } from '@playwright/test';
import type { Evidencia } from '../../support/autocadastro/evidencia';
import { requiredEnv } from '../../support/autocadastro/env';
import type { Massa, Pais } from '../../support/autocadastro/pais';
import { CadastroBase } from './base';

/**
 * Etapas do autocadastro simples. São comuns aos países; o que muda entre eles
 * está descrito em `Pais`.
 */
export class Cadastro extends CadastroBase {
  constructor(
    page: Page,
    evidence: Evidencia,
    private readonly pais: Pais,
    private readonly massa: Massa,
    private readonly documents: () => { front: string; back: string },
  ) {
    super(page, evidence);
  }

  async open() {
    const response = await this.page.goto(
      `/document?company=natura&country=${this.pais.codigo}`,
      { waitUntil: 'domcontentloaded' },
    );
    expect(
      response?.ok(),
      'A primeira tela do cadastro deve responder com sucesso',
    ).toBe(true);
    await this.page
      .waitForLoadState('networkidle', { timeout: 10_000 })
      .catch(() => {});
    await expect(this.field('document')).toBeVisible();
    await this.evidence('cadastro-aberto');
  }

  /** Na rota /document, vários passos podem compartilhar a URL. */
  async currentStep() {
    const route = this.route() || 'document';
    if (route !== 'document') return route;
    for (const name of [
      'document',
      'postalcode',
      'name',
      'phone',
      'email',
      'birthday',
    ])
      if (await this.field(name).count()) return name;
    return 'document';
  }

  readonly steps: Record<string, () => Promise<void>> = {
    document: async () => {
      const terms = this.page.locator('input[name="acceptTerms"]');
      // A hidratação pode limpar o campo depois do preenchimento.
      await expect(async () => {
        await this.fill(this.field('document'), this.massa.document);
        // Remarcar sincroniza o estado se o clique ocorreu antes da hidratação.
        await terms.uncheck();
        await terms.check();
        await expect(this.continueButton()).toBeEnabled({ timeout: 5_000 });
      }).toPass({ timeout: 60_000 });
      await this.advance('documento');
    },
    'document-upload': () => this.documentUpload(),
    'identity-validation': async () => {
      const questions = this.page.getByText(/Mock Equifax Ativo/i);
      await expect(questions.first()).toBeVisible({ timeout: 60_000 });
      const total = await questions.count();
      const answers = this.page.getByRole('radio', {
        name: /^Resposta Correta$/i,
      });
      await expect(answers).toHaveCount(total);
      for (let i = 0; i < total; i++) await answers.nth(i).check();
      await this.evidence('identidade-respostas');
      await this.page
        .getByRole('button', { name: /Enviar respuestas/i })
        .click();
      await expect(
        this.page.getByRole('heading', { name: /identidad verificada/i }),
      ).toBeVisible({ timeout: 60_000 });
      await this.advance('identidade');
    },
    name: async () => {
      await this.fill(this.field('name'), this.massa.name);
      await this.advance('nome');
    },
    phone: async () => {
      await this.fill(this.field('phone'), this.massa.phone);
      const button = this.continueButton();
      await expect(button).toBeEnabled();
      await this.evidence('telefone-preenchido');
      await button.click();
      const left = async () =>
        !['phone', 'phone-validator', 'phone-edit'].includes(this.route()) &&
        !(await this.field('phone').count());
      const next = async () =>
        (await this.otpInput().isVisible()) || (await left());
      // Em QA a geração do código falha às vezes; a própria tela oferece uma
      // nova tentativa, usada uma única vez e registrada na execução.
      const codeError = this.page.getByText(
        /error al generar el código de verificación/i,
      );
      await expect(async () =>
        expect((await codeError.isVisible()) || (await next())).toBe(true),
      ).toPass({ timeout: 60_000 });
      if (await codeError.isVisible()) {
        await this.evidence('erro-ao-gerar-codigo');
        test.info().annotations.push({
          type: 'observacao',
          description:
            'Falha ao gerar o código de verificação; usada uma nova tentativa.',
        });
        await this.page
          .getByRole('button', { name: /inténtalo de nuevo/i })
          .click();
        await expect(codeError).toBeHidden();
        // A tela volta com o telefone vazio (pouco depois de o erro sumir):
        // preenche de novo, com outro número.
        const phone = this.field('phone');
        if (
          await phone
            .waitFor({ timeout: 10_000 })
            .then(() => true)
            .catch(() => false)
        ) {
          await this.page.waitForTimeout(2_000);
          await this.fill(phone, this.pais.massa().phone);
          await expect(this.continueButton()).toBeEnabled();
          await this.continueButton().click();
        }
      }
      await this.waitFor(next, 'código de verificação ou próxima etapa');
      if (await this.otpInput().isVisible()) {
        await this.otpInput().fill(requiredEnv('QA_MOCK_OTP'));
        await this.waitFor(left, 'avanço após o código');
      }
    },
    'phone-validator': async () => {
      const channel = this.page
        .getByRole('button', { name: /sms|whatsapp/i })
        .first();
      await expect(channel.or(this.otpInput()).first()).toBeVisible();
      if (!(await this.otpInput().isVisible())) await channel.click();
      await expect(this.otpInput()).toBeVisible({ timeout: 60_000 });
      await this.otpInput().fill(requiredEnv('QA_MOCK_OTP'));
      await this.advance('validacao-telefone', 90_000);
    },
    'region-comuna': async () => {
      await this.chooseFirstOptions(this.pais.listasDeLocalizacao!);
      await this.advance('localizacao');
    },
    postalcode: async () => {
      await this.fill(this.field('postalcode'), this.massa.postalCode!);
      await this.advance('cep');
    },
    direction: async () => {
      // Nesta tela as listas voltavam a ficar vazias depois de escolhidas.
      // Hipótese: a captura de página inteira redimensiona a janela e reinicia
      // a consulta do código postal. Com a janela mais alta o passo passou.
      await this.page.setViewportSize({ width: 1440, height: 1200 });
      await this.fill(this.field('postalCode'), this.massa.postalCode!);
      // Estado e Ciudad (bloqueados) são preenchidos pela consulta do código
      // postal; escolher antes disso faz as listas serem reiniciadas.
      await expect
        .poll(
          () =>
            this.page
              .locator('input:disabled')
              .evaluateAll(
                (inputs) =>
                  inputs.length > 0 &&
                  inputs.every((i) => (i as HTMLInputElement).value !== ''),
              ),
          { message: 'consulta do código postal', timeout: 60_000 },
        )
        .toBe(true);
      await this.chooseFirstOptions(this.pais.listasDeLocalizacao!);
      await this.advance('localizacao');
    },
    email: async () => {
      await this.fill(this.field('email'), this.massa.email);
      await this.advance('email');
    },
    birthday: async () => {
      await this.fill(
        this.page
          .locator('input[name="birthday"], input[placeholder*="DD" i]')
          .filter({ visible: true }),
        this.massa.birthday,
      );
      await this.advance('nascimento');
    },
    gender: async () => {
      await this.chooseFirstOptions(1);
      await this.advance('genero');
    },
    'marital-status': async () => {
      const radio = this.page.getByRole('radio').first();
      await radio.check();
      await expect(radio).toBeChecked();
      await this.advance('estado-civil');
    },
    funds: async () => {
      await this.chooseFirstOptions(1);
      await this.advance('origem-de-ingressos');
    },
    address: async () => {
      // Campos preenchidos e bloqueados pelo código postal são mantidos.
      for (const [name, value] of Object.entries(this.massa.address)) {
        const field = this.field(name);
        if ((await field.count()) && (await field.first().isEditable()))
          await this.fill(field, value);
      }
      await this.advance('endereco');
    },
    password: async () => {
      const fields = this.page
        .locator('input[type="password"]')
        .filter({ visible: true });
      await expect(fields).toHaveCount(2);
      await fields.nth(0).fill(this.massa.password);
      await fields.nth(1).fill(this.massa.password);
      await fields.nth(1).press('Tab');
      await this.advance('senha', 90_000);
    },
  };

  private async documentUpload() {
    const documents = this.documents();
    const input = this.page.locator('input[type="file"]');
    const sendBack = this.page.getByRole('button', {
      name: /^enviar reverso$/i,
    });
    const confirm = this.page.getByRole('button', { name: /^s[ií], enviar/i });
    const review = async (label: string) => {
      await expect(confirm).toBeEnabled({ timeout: 60_000 });
      await this.evidence(`documento-${label}-revisao`);
      await confirm.click();
      await expect(confirm).toBeHidden({ timeout: 90_000 });
    };

    if (this.pais.documentoNoUpload) {
      await this.page
        .getByRole('radio', { name: this.pais.documentoNoUpload })
        .check();
      await this.advance('tipo-de-documento');
    }

    await expect(
      this.page.getByRole('button', { name: /enviar foto/i }),
    ).toBeVisible();
    await this.evidence('documento-frente-instrucao');
    await input.setInputFiles(documents.front);
    await review('frente');

    await expect(sendBack).toBeEnabled({ timeout: 90_000 });
    await this.evidence('documento-frente-enviado');
    // O reverso abre o seletor de arquivo direto pelo botão.
    const chooser = this.page.waitForEvent('filechooser');
    await sendBack.click();
    await (await chooser).setFiles(documents.back);
    await review('reverso');
    await this.waitFor(
      async () => this.route() !== 'document-upload',
      'saída do envio do documento',
      180_000,
    );
  }

  async submitted() {
    if (this.route() !== 'loading') return false;
    const titles = await this.page
      .getByRole('heading')
      .filter({ visible: true })
      .allInnerTexts();
    return titles.some((title) =>
      /(cadastro (foi )?|registro (fue |ha sido )?)enviado/i.test(
        title.replace(/\s+/g, ' '),
      ),
    );
  }

  async outcome() {
    if (/registration-rejected/.test(this.route())) return 'REJEITADO';
    if (/registration-success|onboarding-redirect/.test(this.route()))
      return 'APROVADO';
    return (await this.submitted()) ? 'REGISTRO ENVIADO' : undefined;
  }
}
