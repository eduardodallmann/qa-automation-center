import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { Cadastro } from '../../pages/autocadastro/cadastro';
import { gerarDocumento } from './documento/gerar';
import {
  ativarBypassBiometria,
  bypassBiometriaConfigurado,
  resultadoBiometria,
} from './bypass';
import { criarEvidencia } from './evidencia';
import type { Pais } from './pais';

const finalRoute = /registration-(success|rejected)|onboarding-redirect/;

export function anotacoes(pais: Pais) {
  const alcance = pais.biometria
    ? 'passando pela biometria com o bypass de automação (QA_TEST_AUTOMATION_KEY); sem a chave, para na biometria e fica ignorado'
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

  // Bypass de biometria (JAEI-6367): só com a chave de QA configurada.
  const usarBypass = Boolean(pais.biometria) && bypassBiometriaConfigurado();
  const resultadoPedido = resultadoBiometria();
  const bypass = usarBypass
    ? await ativarBypassBiometria(
        page,
        String(testInfo.project.use.baseURL ?? ''),
        resultadoPedido,
      )
    : undefined;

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
      await page
        .waitForLoadState('networkidle', { timeout: 10_000 })
        .catch(() => {});
      if (!bypass) {
        // A tela da biometria fica em branco no navegador automatizado, então
        // não há elemento dela para validar: o bloqueio é pela rota.
        await cadastro.evidence('bloqueio-biometria');
        test.skip(
          true,
          `BLOQUEADO: ${pais.nome} exige biometria; defina QA_TEST_AUTOMATION_KEY para usar o bypass. Etapas anteriores concluídas.`,
        );
      } else {
        const aceito = await expect
          .poll(() => bypass.aceito, { timeout: 30_000 })
          .toBe(true)
          .then(() => true)
          .catch(() => false);
        if (!aceito) {
          await cadastro.evidence('bypass-nao-aceito');
          test.skip(
            true,
            `BLOQUEADO: o servidor não aceitou o bypass de biometria para ${pais.nome} (a JAEI-6367 cobre só o BR no servidor). Etapas anteriores concluídas.`,
          );
        }
        const esperado =
          resultadoPedido === 'reproved' ? 'REPROVED' : 'APPROVED';
        await test.step(`Biometria pelo bypass (${esperado})`, async () => {
          await expect
            .poll(() => bypass.resposta, {
              message: 'resposta de check-caf-execution',
              timeout: 60_000,
            })
            .toBe(esperado);
          if (resultadoPedido === 'reproved') {
            await cadastro.evidence('biometria-reprovada');
            result = 'BIOMETRIA REPROVADA';
          } else {
            await cadastro.waitFor(
              async () => cadastro.route() !== 'document-upload',
              'saída da biometria',
              90_000,
            );
          }
        });
        if (result) break;
        previous = step;
        continue;
      }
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
