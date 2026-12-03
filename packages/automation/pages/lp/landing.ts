import { expect, type Page } from '@playwright/test';

export interface Conteudo {
  idioma: string;
  tituloAba: string;
  titulos: string[];
  textos: string[];
  imagens: string[];
  links: string[];
}

export async function abrirLp(page: Page, caminho: string) {
  const response = await page.goto(caminho, { waitUntil: 'domcontentloaded' });
  expect(response?.status(), 'A LP deve responder com sucesso').toBeLessThan(
    400,
  );
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({
    timeout: 30_000,
  });
  await page
    .waitForLoadState('networkidle', { timeout: 20_000 })
    .catch(() => {});
}

/** Percorre a página para carregar o conteúdo sob demanda e volta ao topo. */
export async function percorrer(page: Page) {
  for (let i = 0; i < 40; i++) {
    await page.mouse.wheel(0, 700);
    await page.waitForTimeout(200);
    const fim = await page.evaluate(
      () => innerHeight + scrollY >= document.body.scrollHeight - 5,
    );
    if (fim) break;
  }
  await page
    .waitForLoadState('networkidle', { timeout: 15_000 })
    .catch(() => {});
  await page.evaluate(() => scrollTo(0, 0));
}

/** Endereços das imagens da própria Natura (marcadores de terceiros ficam fora). */
export function imagensDaPagina(page: Page) {
  return page.evaluate(() => {
    const fundo = [...document.querySelectorAll('*')].flatMap((e) =>
      [
        ...getComputedStyle(e).backgroundImage.matchAll(/url\("([^"]+)"\)/g),
      ].map((m) => m[1]!),
    );
    const tags = [...document.images].map((i) => i.currentSrc || i.src);
    return [...new Set([...tags, ...fundo])].filter((src) => {
      if (!src || src.startsWith('data:')) return false;
      const host = new URL(src, location.href).hostname;
      return /natura|avon/.test(host) && !host.startsWith('protinol.');
    });
  });
}

/** Tenta carregar cada imagem no próprio navegador e devolve as que falham. */
export function imagensQuebradas(page: Page, enderecos: string[]) {
  return page.evaluate(
    (lista) =>
      Promise.all(
        lista.map(
          (src) =>
            new Promise<string | null>((resolve) => {
              const image = new Image();
              const timer = setTimeout(() => resolve(src), 20_000);
              const fim = (erro: string | null) => {
                clearTimeout(timer);
                resolve(erro);
              };
              image.onload = () => fim(image.naturalWidth ? null : src);
              image.onerror = () => fim(src);
              image.src = src;
            }),
        ),
      ).then((r) => r.filter((src): src is string => src !== null)),
    enderecos,
  );
}

export async function coletarConteudo(page: Page): Promise<Conteudo> {
  const imagens = (await imagensDaPagina(page)).map((src) =>
    new URL(src).pathname.split('/').slice(-2).join('/'),
  );
  const dados = await page.evaluate(() => {
    const limpo = (s: string) => s.replace(/\s+/g, ' ').trim();
    const linhas = (s: string) => s.split('\n').map(limpo).filter(Boolean);
    // O formulário muda com o Canary e tem teste próprio.
    const formulario = new Set(
      [...document.querySelectorAll('form')].flatMap((f) =>
        linhas(f.innerText),
      ),
    );
    return {
      idioma: document.documentElement.lang,
      tituloAba: document.title,
      titulos: [...document.querySelectorAll('h1,h2,h3,h4')]
        .map((e) => limpo((e as HTMLElement).innerText))
        .filter(Boolean),
      textos: linhas(document.body.innerText).filter((l) => !formulario.has(l)),
      links: [...document.querySelectorAll('a[href]')].map((a) => {
        const url = new URL((a as HTMLAnchorElement).href);
        const texto =
          limpo((a as HTMLElement).innerText) ||
          a.getAttribute('aria-label') ||
          '';
        const pais = url.searchParams.get('country');
        const destino = ['http:', 'https:'].includes(url.protocol)
          ? `${url.origin}${url.pathname}${pais ? `?country=${pais}` : ''}`
          : url.href;
        return `${texto} -> ${destino}`;
      }),
    };
  });
  const unicos = (lista: string[]) => [...new Set(lista)].sort();
  return {
    ...dados,
    titulos: unicos(dados.titulos),
    textos: unicos(dados.textos),
    imagens: unicos(imagens),
    links: unicos(dados.links),
  };
}
