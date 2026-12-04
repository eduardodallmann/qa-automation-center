import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { abrirLp } from '../../../pages/lp/landing';
import type { PaisLp } from '../../../support/lp/paises';

export const cadastro = 'accounts-qa.natura-avon.com/document';

/** O que esta visita deve mostrar e qual referência vale para ela. */
export interface Visita {
  parametroCadastro?: string;
  referencia: string;
}

async function identificarVisita(
  page: Page,
  pais: PaisLp,
  testInfo: TestInfo,
): Promise<Visita> {
  if (!pais.canary)
    return {
      parametroCadastro: pais.parametroCadastro,
      referencia: pais.codigo,
    };
  const variante = () =>
    new URL(page.url()).searchParams.get('heroFormVariant');
  await expect.poll(variante, { timeout: 30_000 }).not.toBeNull();
  testInfo.annotations.push({ type: 'variante', description: variante()! });
  return {
    // Na variante "control" não há formulário: os botões abrem o cadastro.
    parametroCadastro: variante() === 'control' ? 'mexico' : undefined,
    referencia: `${pais.codigo}-${variante()}`,
  };
}

export function caso(
  pais: PaisLp,
  cenario: string,
  titulo: string,
  descricao: string,
  corpo: (page: Page, testInfo: TestInfo, visita: Visita) => Promise<void>,
) {
  const sigla = pais.codigo.toUpperCase();
  test(
    `LP | ${sigla} | ${titulo}`,
    {
      tag: [
        `@id-lp-${pais.codigo}-${cenario}`,
        '@lp-regressivo',
        `@${pais.codigo}`,
        `@lp-${cenario}`,
      ],
      annotation: [
        { type: 'description', description: `${descricao} (${pais.nome}, QA)` },
        { type: 'system', description: 'lp-cadastro' },
        { type: 'suite', description: 'regressao' },
        { type: 'environments', description: 'lp-cadastro-qa' },
        // Retirar quando a LP do Peru mostrar as mensagens em espanhol.
        ...(pais.codigo === 'pe' && cenario.startsWith('invalido-')
          ? [
              {
                type: 'known-issue',
                description:
                  'A LP do Peru mostra mensagens em português (defeito confirmado em 04/12/2026).',
              },
            ]
          : []),
      ],
    },
    async ({ page }, testInfo) => {
      test.setTimeout(120_000);
      await test.step('Abrir a LP', () => abrirLp(page, pais.caminho));
      await corpo(
        page,
        testInfo,
        await identificarVisita(page, pais, testInfo),
      );
    },
  );
}

export async function preencherPrimeiraEtapa(page: Page, pais: PaisLp) {
  const massa = pais.massa();
  const campo = (nome: string) => page.locator(`input[name="${nome}"]`);
  if (pais.codigo === 'pe')
    await page.locator('select[name="documentType"]').selectOption('19');
  const valores = pais.parametroCadastro
    ? { document: massa.document }
    : { document: massa.document, name: massa.name, phone: massa.phone };
  for (const [nome, valor] of Object.entries(valores)) {
    if (!(await campo(nome).count())) continue;
    await campo(nome).click();
    await campo(nome).fill('');
    await campo(nome).pressSequentially(valor.replace(/-/g, ''), { delay: 30 });
    await campo(nome).press('Tab');
  }
  if (pais.codigo === 'co')
    await page.getByRole('radio', { name: 'No' }).check();
  // Remarcar sincroniza o estado se o clique ocorreu antes da hidratação.
  await page.getByRole('checkbox').first().uncheck();
  await page.getByRole('checkbox').first().check();
}

/** Onde está o formulário inicial: na própria LP ou no cadastro aberto em outra aba. */
export async function abrirFormulario(page: Page, visita: Visita) {
  if (!visita.parametroCadastro) return page;
  const popup = page.waitForEvent('popup');
  await page
    .locator(`a[href*="${cadastro}"]`)
    .filter({ visible: true })
    .first()
    .click();
  return popup;
}

export const botaoAvancar = (alvo: Page, visita: Visita) =>
  alvo.getByRole('button', {
    name: visita.parametroCadastro
      ? /^continuar$/i
      : /^continuar (aqui|tu registro)$/i,
  });
