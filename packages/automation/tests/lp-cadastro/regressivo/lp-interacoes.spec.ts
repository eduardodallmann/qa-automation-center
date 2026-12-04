import { expect, test, type Page } from '@playwright/test';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { percorrer } from '../../../pages/lp/landing';
import { criarEvidencia } from '../../../support/autocadastro/evidencia';
import {
  camposDoPais,
  invalidos,
  nomeDoCampo,
} from '../../../support/lp/invalidos';
import { paisesLp } from '../../../support/lp/paises';
import {
  atualizarReferencia,
  conferirLista,
  imagemDeReferencia,
} from '../../../support/lp/referencia';
import {
  abrirFormulario,
  botaoAvancar,
  caso,
  preencherPrimeiraEtapa,
} from './comum';

// Mesmo motivo de lp.spec.ts: sem janela a LP de QA se comporta diferente.
test.use({ headless: Boolean(process.env.CI) });

const limpo = (texto: string | null) =>
  (texto ?? '').replace(/\s+/g, ' ').trim();

const videosDaPagina = (page: Page) =>
  page.locator(
    'a:has(i.natds-icons-filled-media-play), a[href*="youtu.be/"], a[href*="youtube.com/watch"]',
  );

const idDoYoutube = (url: string) =>
  url.match(/(?:embed\/|youtu\.be\/|[?&]v=)([\w-]{11})/)?.[1];

for (const pais of paisesLp) {
  caso(
    pais,
    'faq',
    'FAQ - cada pergunta abre com a resposta de referência',
    'Cada pergunta do FAQ abre e mostra a resposta da referência',
    async (page, testInfo) => {
      await percorrer(page);
      const evidencia = criarEvidencia(page, testInfo);
      // A seção inteira também leva o marcador; aqui só os itens com pergunta.
      const botao = '[role="button"][aria-controls]';
      const itens = page.locator(
        `[data-gtm-category-ga4="landing_faq"]:has(> div > div > ${botao})`,
      );
      const perguntas = itens.locator(botao);
      const total = await perguntas.count();
      expect(total, 'A LP deve ter perguntas').toBeGreaterThan(0);
      const atual: { pergunta: string; resposta: string }[] = [];
      for (let i = 0; i < total; i++) {
        const pergunta = perguntas.nth(i);
        if ((await pergunta.getAttribute('aria-expanded')) !== 'true')
          await pergunta.click();
        await expect(pergunta).toHaveAttribute('aria-expanded', 'true');
        // A resposta é o bloco depois do cabeçalho. O `aria-controls` da
        // pergunta aponta para um id que não existe na página.
        const resposta = itens.nth(i).locator(':scope > div:nth-child(2)');
        await expect(resposta).toBeVisible();
        const texto = limpo(await resposta.textContent());
        expect.soft(texto, `Resposta ${i + 1} vazia`).not.toBe('');
        atual.push({
          pergunta: limpo(await pergunta.textContent()),
          resposta: texto,
        });
        await evidencia(`faq-${String(i + 1).padStart(2, '0')}`);
      }
      expect(atual).toEqual(conferirLista(`${pais.codigo}.faq`, atual));
    },
  );

  caso(
    pais,
    'videos',
    'Vídeos - abrem e estão disponíveis',
    'Cada vídeo da LP abre e existe no YouTube',
    async (page, testInfo, visita) => {
      await percorrer(page);
      const evidencia = criarEvidencia(page, testInfo);
      const videos = videosDaPagina(page).filter({ visible: true });
      const total = await videos.count();
      const atual: string[] = [];
      for (let i = 0; i < total; i++) {
        const video = videos.nth(i);
        const href = await video.getAttribute('href');
        await video.scrollIntoViewIfNeeded();
        let endereco: string;
        if (href) {
          const popup = page.waitForEvent('popup');
          await video.click();
          const aba = await popup;
          await aba.waitForLoadState('domcontentloaded');
          endereco = aba.url();
          await criarEvidencia(aba, testInfo)(`video-${i + 1}`);
          await aba.close();
          if (href.includes('youtu.be/') && href.includes('&'))
            testInfo.annotations.push({
              type: 'observacao',
              description: `Link de vídeo malformado: ${href}`,
            });
        } else {
          await video.click();
          const quadro = page.locator('iframe[src*="youtube.com/embed/"]');
          await expect(quadro).toBeVisible();
          endereco = (await quadro.getAttribute('src'))!;
          await page.waitForTimeout(3_000);
          await evidencia(`video-${i + 1}`);
          await page.keyboard.press('Escape');
          await expect(quadro).toBeHidden();
        }
        const id = idDoYoutube(endereco);
        expect(
          id,
          `Vídeo ${i + 1} sem identificador: ${endereco}`,
        ).toBeTruthy();
        const oembed = await page.request.get(
          `https://www.youtube.com/oembed?format=json&url=https://youtu.be/${id}`,
        );
        expect.soft(oembed.status(), `Vídeo ${id} indisponível`).toBe(200);
        atual.push(id!);
      }
      expect(atual).toEqual(
        conferirLista(`${visita.referencia}.videos`, atual),
      );
      if (!total) {
        await evidencia('sem-videos');
        testInfo.annotations.push({
          type: 'observacao',
          description: 'A LP não tem vídeos; a referência confirma.',
        });
      }
    },
  );

  caso(
    pais,
    'visual',
    'Visual - igual à imagem de referência',
    'A página inteira é igual à imagem de referência guardada nesta máquina',
    async (page, testInfo, visita) => {
      await percorrer(page);
      await page.waitForTimeout(2_000);
      // Quando o `hero-form` falha, a LP troca o formulário por um botão. Sem
      // esta checagem, a falha viraria imagem de referência.
      if (!visita.parametroCadastro)
        await expect(
          page.locator('form input[name="phone"]'),
          'A LP deve exibir o formulário inicial',
        ).toBeVisible({ timeout: 30_000 });
      const nome = visita.referencia;
      const opcoes = {
        fullPage: true,
        animations: 'disabled' as const,
        mask: [page.locator('iframe')],
      };
      if (atualizarReferencia()) {
        mkdirSync(dirname(imagemDeReferencia(nome)), { recursive: true });
        await page.screenshot({ ...opcoes, path: imagemDeReferencia(nome) });
        return;
      }
      test.skip(
        !existsSync(imagemDeReferencia(nome)),
        `BLOQUEADO: sem imagem de referência de ${nome} nesta máquina; rode com QA_LP_ATUALIZAR=1.`,
      );
      await criarEvidencia(page, testInfo)('lp-visual');
      await expect(page).toHaveScreenshot(`${nome}.png`, {
        ...opcoes,
        // A página inteira é grande: 0,1% já é perto de um bloco de 110 x 110 px.
        maxDiffPixelRatio: 0.001,
        timeout: 30_000,
      });
    },
  );

  for (const campo of camposDoPais(pais.codigo)) {
    caso(
      pais,
      `invalido-${campo}`,
      `Valores inválidos no ${nomeDoCampo[campo]} - exibe mensagem e bloqueia o avanço`,
      `Cada valor inválido de ${nomeDoCampo[campo]} mostra a mensagem e mantém o avanço desabilitado; nada é enviado`,
      async (page, testInfo, visita) => {
        const casos = invalidos[visita.referencia]?.[campo];
        test.skip(
          !casos,
          `A variante ${visita.referencia} não tem o campo ${nomeDoCampo[campo]}.`,
        );
        const alvo = await abrirFormulario(page, visita);
        const evidencia = criarEvidencia(alvo, testInfo);
        const avancar = botaoAvancar(alvo, visita);
        await expect(
          alvo.getByRole('checkbox').first(),
          'O formulário inicial deve carregar',
        ).toBeVisible({
          timeout: 40_000,
        });
        // No cadastro, a hidratação pode limpar o campo depois de preenchido.
        await expect(async () => {
          await preencherPrimeiraEtapa(alvo, {
            ...pais,
            parametroCadastro: visita.parametroCadastro,
          });
          await expect(avancar).toBeEnabled({ timeout: 5_000 });
        }).toPass({ timeout: 60_000 });
        const input = alvo.locator(`input[name="${campo}"]`).first();
        const valido = await input.inputValue();
        // O menor bloco que contém o campo e o texto de apoio dele.
        const bloco = input.locator('xpath=ancestor::div[2]');
        const digitar = async (valor: string) => {
          await input.click();
          await input.fill('');
          if (valor) await input.pressSequentially(valor, { delay: 20 });
          await input.press('Tab');
        };
        for (const [i, invalido] of casos!.entries()) {
          await test.step(`${nomeDoCampo[campo]}: ${invalido.descricao}`, async () => {
            await digitar(invalido.valor);
            await expect.soft(bloco).toContainText(invalido.mensagem);
            await expect.soft(avancar).toBeDisabled();
            await evidencia(`invalido-${i + 1}-${invalido.descricao}`);
          });
        }
        // Prova que o bloqueio vinha deste campo.
        await digitar(valido);
        await expect(avancar).toBeEnabled();
      },
    );
  }
}
