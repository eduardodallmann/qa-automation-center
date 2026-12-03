import { expect, test, type Page, type TestInfo } from '@playwright/test';
import {
  abrirLp,
  coletarConteudo,
  imagensDaPagina,
  imagensQuebradas,
  percorrer,
} from '../../../pages/lp/landing';
import { criarEvidencia } from '../../../support/autocadastro/evidencia';
import { paisesLp, type PaisLp } from '../../../support/lp/paises';
import {
  atualizarReferencia,
  gravarReferencia,
  lerReferencia,
} from '../../../support/lp/referencia';

// Sem janela, a LP de QA não carrega o formulário (erro de CORS no hero-form)
// e o accounts-qa responde 403. Por isso, fora do CI o Chromium abre visível.
test.use({ headless: Boolean(process.env.CI) });

const cadastro = 'accounts-qa.natura-avon.com/document';

/** O que esta visita deve mostrar e qual referência vale para ela. */
interface Visita {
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

function caso(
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

/** Botões da página que levam ao cadastro (fora do formulário, vídeos e FAQ). */
const botoesDeCadastro = (page: Page) =>
  page
    .locator('button:visible:not(form button)')
    .filter({ hasText: /\S/ })
    .filter({ hasNotText: /assistir|ver video|calcular|spotify|youtube|\?/i });

async function preencherPrimeiraEtapa(page: Page, pais: PaisLp) {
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
    await campo(nome).pressSequentially(valor.replace(/-/g, ''), { delay: 30 });
    await campo(nome).press('Tab');
  }
  if (pais.codigo === 'co')
    await page.getByRole('radio', { name: 'No' }).check();
  await page.getByRole('checkbox').first().check();
}

for (const pais of paisesLp) {
  caso(
    pais,
    'carregamento',
    'Carregamento - exibe idioma e títulos',
    'A LP abre com o idioma, o título da aba e os títulos de referência',
    async (page, testInfo, visita) => {
      await percorrer(page);
      const atual = await coletarConteudo(page);
      await criarEvidencia(page, testInfo)('lp-carregada');
      if (atualizarReferencia())
        return gravarReferencia(visita.referencia, atual);
      const esperado = lerReferencia(visita.referencia);
      expect.soft(atual.idioma).toBe(esperado.idioma);
      expect.soft(atual.tituloAba).toBe(esperado.tituloAba);
      expect(atual.titulos).toEqual(esperado.titulos);
    },
  );

  caso(
    pais,
    'imagens',
    'Imagens - todas carregam',
    'Nenhuma imagem da LP está quebrada ou faltando em relação à referência',
    async (page, testInfo, visita) => {
      await percorrer(page);
      const enderecos = await imagensDaPagina(page);
      expect(enderecos.length, 'A LP deve ter imagens').toBeGreaterThan(0);
      const quebradas = await imagensQuebradas(page, enderecos);
      await criarEvidencia(page, testInfo)('lp-imagens');
      expect.soft(quebradas, 'Imagens quebradas').toEqual([]);
      if (atualizarReferencia()) return;
      const atual = await coletarConteudo(page);
      expect(atual.imagens).toEqual(lerReferencia(visita.referencia).imagens);
    },
  );

  caso(
    pais,
    'textos',
    'Textos - iguais à referência',
    'Os textos visíveis da LP são os mesmos da referência',
    async (page, testInfo, visita) => {
      await percorrer(page);
      const atual = await coletarConteudo(page);
      await criarEvidencia(page, testInfo)('lp-textos');
      if (atualizarReferencia()) return;
      expect(atual.textos).toEqual(lerReferencia(visita.referencia).textos);
    },
  );

  caso(
    pais,
    'links',
    'Links - destinos corretos e disponíveis',
    'Os links têm os destinos da referência e os da Natura respondem',
    async (page, _testInfo, visita) => {
      await percorrer(page);
      const { links } = await coletarConteudo(page);
      if (!atualizarReferencia())
        expect.soft(links).toEqual(lerReferencia(visita.referencia).links);
      const destinos = new Set(
        links
          .map((l) => l.split(' -> ')[1]!)
          .filter((url) =>
            /^https:\/\/[^/]*(natura|avon)[^/]*\.[a-z.]+(\/|$)/.test(url),
          )
          .filter((url) => !url.includes(cadastro)),
      );
      for (const url of destinos) {
        const aba = await page.context().newPage();
        const status = await aba
          .goto(url, { waitUntil: 'commit', timeout: 30_000 })
          .then((r) => r?.status() ?? 200)
          // Arquivos para download interrompem a navegação.
          .catch((e: Error) => (e.message.includes('Download') ? 200 : 0));
        expect.soft(status > 0 && status < 400, `${status} ${url}`).toBe(true);
        await aba.close();
      }
    },
  );

  caso(
    pais,
    'botoes',
    pais.canary
      ? 'Botões de cadastro - levam ao cadastro da variante exibida'
      : pais.parametroCadastro
        ? 'Botões de cadastro - abrem o cadastro do país'
        : 'Botões de cadastro - levam ao formulário',
    'Os botões de cadastro da página levam ao lugar certo',
    async (page, testInfo, visita) => {
      const evidencia = criarEvidencia(page, testInfo);
      if (visita.parametroCadastro) {
        const links = page.locator(`a[href*="${cadastro}"]`);
        const hrefs = await links.evaluateAll((l) =>
          l.map((a) => (a as HTMLAnchorElement).href),
        );
        expect(hrefs.length, 'Há botões de cadastro').toBeGreaterThan(0);
        for (const href of hrefs) {
          const url = new URL(href);
          expect
            .soft(url.searchParams.get('country'))
            .toBe(visita.parametroCadastro);
          expect.soft(url.searchParams.get('company')).toBe('natura');
        }
        const popup = page.waitForEvent('popup');
        await links.filter({ visible: true }).first().click();
        const destino = await popup;
        await expect(destino.locator('input[name="document"]')).toBeVisible({
          timeout: 40_000,
        });
        await criarEvidencia(destino, testInfo)('cadastro-aberto');
        return;
      }
      await percorrer(page);
      const formulario = page.locator('form input[name="phone"]');
      const botoes = botoesDeCadastro(page);
      const total = await botoes.count();
      expect(total, 'Há botões de cadastro').toBeGreaterThan(0);
      for (let i = 0; i < total; i++) {
        const botao = botoes.nth(i);
        const nome = (await botao.innerText()).trim();
        await botao.scrollIntoViewIfNeeded();
        await botao.click();
        await expect
          .soft(formulario, `Botão "${nome}" leva ao formulário`)
          .toBeInViewport({ timeout: 8_000 });
      }
      await evidencia('formulario-apos-botoes');
    },
  );

  caso(
    pais,
    'formulario',
    'Formulário inicial - habilita o avanço sem enviar',
    'O avanço começa desabilitado e habilita com dados sintéticos e aceite; nada é enviado',
    async (page, testInfo, visita) => {
      let alvo = page;
      if (visita.parametroCadastro) {
        const popup = page.waitForEvent('popup');
        await page
          .locator(`a[href*="${cadastro}"]`)
          .filter({ visible: true })
          .first()
          .click();
        alvo = await popup;
      }
      const evidencia = criarEvidencia(alvo, testInfo);
      const avancar = alvo.getByRole('button', {
        name: visita.parametroCadastro
          ? /^continuar$/i
          : /^continuar (aqui|tu registro)$/i,
      });
      await expect(alvo.getByRole('checkbox').first()).toBeVisible({
        timeout: 40_000,
      });
      await expect(avancar).toBeDisabled();
      await evidencia('formulario-vazio');
      await preencherPrimeiraEtapa(alvo, {
        ...pais,
        parametroCadastro: visita.parametroCadastro,
      });
      await expect(avancar).toBeEnabled();
      await evidencia('formulario-preenchido');
    },
  );
}
