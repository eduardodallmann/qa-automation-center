import { test } from '@playwright/test';
import {
  anotacoes,
  cadastroCompleto,
} from '../../../support/autocadastro/caso';
import { chile } from '../../../support/autocadastro/paises';

// Trace sempre desligado: ele gravaria os headers do bypass de biometria
// (JAEI-6367), que carregam o segredo. Vídeo e capturas seguem o modo de evidência.
test.use({ trace: 'off' });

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
