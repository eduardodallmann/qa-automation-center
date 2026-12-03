import { test, expect } from '@playwright/test';
import { CadastroEc } from '../../../pages/autocadastro/ec';
import { gerarCedulaEc } from '../../../support/autocadastro/documento/gerar';
import { criarEvidencia } from '../../../support/autocadastro/evidencia';
import { massaEc } from '../../../support/autocadastro/massa/ec';

const finalRoute = /registration-(success|rejected)|onboarding-redirect/;

// No Windows, gravar o trace deste fluxo longo estoura o limite global de 10 min.
// Vídeo, capturas e relatório continuam conforme o modo de evidência.
if (process.platform === 'win32') test.use({ trace: 'off' });

test(
  'Autocadastro EC chega ao resultado final do cadastro',
  {
    tag: ['@id-autocadastro-ec-cadastro-completo', '@autocadastro', '@ec'],
    annotation: [
      {
        type: 'description',
        description:
          'Cria um cadastro sintético no Equador em QA, do documento até o resultado (aprovado, rejeitado ou registro enviado).',
      },
      { type: 'system', description: 'autocadastro' },
      { type: 'suite', description: 'regressao' },
      { type: 'environments', description: 'autocadastro-qa' },
    ],
  },
  async ({ page }, testInfo) => {
    test.setTimeout(480_000);
    const massa = massaEc();
    const cadastro = new CadastroEc(
      page,
      criarEvidencia(page, testInfo),
      massa,
      () => gerarCedulaEc(massa, testInfo.outputPath('documento')),
    );

    await test.step('Abrir o cadastro EC', () => cadastro.open());

    let result: string | undefined;
    let previous = '';
    for (let i = 0; i < 25 && !result; i++) {
      if (cadastro.route() === 'loading')
        await test.step('Aguardar o processamento', async () => {
          await cadastro.waitFor(
            async () =>
              cadastro.route() !== 'loading' || (await cadastro.submitted()),
            'processamento do cadastro',
            180_000,
          );
          if (await cadastro.submitted())
            await page
              .waitForURL(finalRoute, { timeout: 45_000 })
              .catch(() => {});
          console.log(`Processamento terminou em /${cadastro.route()}`);
        });
      result = await cadastro.outcome();
      if (result) break;
      const step = await cadastro.currentStep();
      expect(step, 'A mesma etapa não pode repetir').not.toBe(previous);
      const run = cadastro.steps[step];
      if (!run) throw new Error(`Etapa não mapeada: ${step}`);
      console.log(`${new Date().toISOString()} etapa ${step}`);
      await test.step(`Etapa ${step}`, run);
      previous = step;
    }

    await test.step('Validar o resultado final', async () => {
      expect(result, 'O cadastro deve chegar ao fim').toBeDefined();
      await cadastro.evidence('resultado-final');
      testInfo.annotations.push({ type: 'resultado', description: result! });
      console.log(`Resultado do cadastro EC: ${result}`);
    });
  },
);
