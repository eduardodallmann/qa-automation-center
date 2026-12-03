import type { Page } from '@playwright/test';
import { requiredEnv } from './env';

/** Resultado pedido ao bypass de biometria (JAEI-6367). */
export type ResultadoBiometria = 'approved' | 'reproved';

/** O que a página recebeu das duas rotas do bypass. */
export type EstadoBypass = {
  /** `get-ocr-url` respondeu `{ bypass: true }`. */
  aceito: boolean;
  /** Resposta de `check-caf-execution`. */
  resposta?: 'APPROVED' | 'REPROVED';
};

/** O bypass só é usado quando a chave de QA está configurada. */
export function bypassBiometriaConfigurado() {
  return Boolean(process.env.QA_TEST_AUTOMATION_KEY);
}

export function resultadoBiometria(): ResultadoBiometria {
  const valor = process.env.QA_BIOMETRIA_RESULTADO || 'approved';
  if (valor !== 'approved' && valor !== 'reproved')
    throw new Error(
      'CONFIGURACAO_INVALIDA: QA_BIOMETRIA_RESULTADO deve ser approved ou reproved.',
    );
  return valor;
}

/**
 * Envia os headers do bypass apenas às duas rotas do contrato e apenas à
 * origem do cadastro. Não usar `setExtraHTTPHeaders`: enviaria o segredo a
 * terceiros. O segredo nunca é impresso; o trace deve ficar desligado.
 */
export async function ativarBypassBiometria(
  page: Page,
  baseURL: string,
  resultado: ResultadoBiometria,
): Promise<EstadoBypass> {
  const chave = requiredEnv('QA_TEST_AUTOMATION_KEY');
  const origem = new URL(baseURL).origin;
  const alvo = /\/api\/(?:[^/]+\/get-ocr-url|check-caf-execution)$/;
  const bypass =
    resultado === 'reproved' ? 'biometrics=reproved' : 'biometrics';
  const estado: EstadoBypass = { aceito: false };

  await page.route(
    (url) => url.origin === origem && alvo.test(url.pathname),
    (route) =>
      route.continue({
        headers: {
          ...route.request().headers(),
          'x-test-automation-key': chave,
          'x-test-automation-bypass': bypass,
        },
      }),
  );
  page.on('response', async (response) => {
    const url = new URL(response.url());
    if (url.origin !== origem || !alvo.test(url.pathname)) return;
    const corpo = await response.text().catch(() => '');
    if (url.pathname.endsWith('get-ocr-url')) {
      if (/"bypass"\s*:\s*true/.test(corpo)) estado.aceito = true;
    } else {
      const m = corpo.match(/APPROVED|REPROVED/);
      if (m) estado.resposta = m[0] as 'APPROVED' | 'REPROVED';
    }
  });
  return estado;
}
