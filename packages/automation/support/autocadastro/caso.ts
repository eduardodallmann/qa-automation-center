import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { Cadastro } from '../../pages/autocadastro/cadastro';
import { gerarDocumento } from './documento/gerar';
import { criarEvidencia } from './evidencia';
import type { Pais } from './pais';

const finalRoute = /registration-(success|rejected)|onboarding-redirect/;

export function anotacoes(pais: Pais) {
  const alcance = pais.biometria
    ? 'até a biometria, onde fica bloqueado (marcado como ignorado); com o bypass, deve enviar o registro'
    : 'até o resultado: aprovado, rejeitado ou registro enviado';
  return [
    {
      type: 'description',
      description: `Cria um cadastro sintético (${pais.nome}) em QA, do documento ${alcance}.`,
    },
    { type: 'system', description: 'autocadastro' },
    { type: 'suite', description: 'regressao' },
    { type: 'environments', description: 'autocadastro-qa' },
  ];
}

/** Percorre o cadastro até o fim, decidindo cada etapa pela tela exibida. */
export async function cadastroCompleto(
  pais: Pais,
  page: Page,
  testInfo: TestInfo,
) {
  test.setTimeout(480_000);
  const massa = pais.massa();
  // Na execução em lote, informa quem foi cadastrado (dados sintéticos).
  if (process.env.QA_MASSA_FILE)
    writeFileSync(
      process.env.QA_MASSA_FILE,
      JSON.stringify({
        document: massa.document,
        email: massa.email,
        password: massa.password,
      }),
    );
  const cadastro = new Cadastro(
    page,
    criarEvidencia(page, testInfo),
    pais,
    massa,
    () => gerarDocumento(pais, massa, testInfo.outputPath('documento')),
  );

  await test.step(`Abrir o cadastro (${pais.nome})`, () => cadastro.open());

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
      });
    result = await cadastro.outcome();
    if (result) break;
    const step = await cadastro.currentStep();
    expect(step, 'A mesma etapa não pode repetir').not.toBe(previous);
    const run = cadastro.steps[step];
    if (!run) throw new Error(`Etapa não mapeada: ${step}`);
    if (step === 'document-upload' && pais.biometria) {
      // A tela da biometria fica em branco no navegador automatizado, então não
      // há elemento dela para validar: o bloqueio é reconhecido pela rota.
      await page
        .waitForLoadState('networkidle', { timeout: 10_000 })
        .catch(() => {});
      await cadastro.evidence('bloqueio-biometria');
      test.skip(
        true,
        `BLOQUEADO: ${pais.nome} exige biometria; aguardando o bypass de automação. Etapas anteriores concluídas.`,
      );
    }
    console.log(`${new Date().toISOString()} etapa ${step}`);
    await test.step(`Etapa ${step}`, run);
    previous = step;
  }

  await test.step('Validar o resultado final', async () => {
    expect(result, 'O cadastro deve chegar ao fim').toBeDefined();
    await cadastro.evidence('resultado-final');
    testInfo.annotations.push({ type: 'resultado', description: result! });
    console.log(`Resultado do cadastro (${pais.nome}): ${result}`);
  });
}
