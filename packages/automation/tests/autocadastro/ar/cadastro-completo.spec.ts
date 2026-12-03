import { test } from '@playwright/test';
import {
  anotacoes,
  cadastroCompleto,
} from '../../../support/autocadastro/caso';
import { argentina } from '../../../support/autocadastro/paises';

// No Windows, gravar o trace deste fluxo longo estoura o limite global de 10 min.
// Vídeo, capturas e relatório continuam conforme o modo de evidência.
if (process.platform === 'win32') test.use({ trace: 'off' });

test(
  'Autocadastro | AR | Cadastro completo com biometria - envia o registro',
  {
    tag: [
      '@id-autocadastro-ar-cadastro-completo',
      '@autocadastro',
      '@ar',
      '@biometria',
    ],
    annotation: anotacoes(argentina),
  },
  ({ page }, testInfo) => cadastroCompleto(argentina, page, testInfo),
);
