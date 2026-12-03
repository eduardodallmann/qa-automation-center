import { test } from '@playwright/test';
import {
  anotacoes,
  cadastroCompleto,
} from '../../../support/autocadastro/caso';
import { chile } from '../../../support/autocadastro/paises';

// No Windows, gravar o trace deste fluxo longo estoura o limite global de 10 min.
// Vídeo, capturas e relatório continuam conforme o modo de evidência.
if (process.platform === 'win32') test.use({ trace: 'off' });

test(
  'Autocadastro | CL | Cadastro completo com biometria - envia o registro',
  {
    tag: [
      '@id-autocadastro-cl-cadastro-completo',
      '@autocadastro',
      '@cl',
      '@biometria',
    ],
    annotation: anotacoes(chile),
  },
  ({ page }, testInfo) => cadastroCompleto(chile, page, testInfo),
);
