import { test } from '@playwright/test';
import {
  anotacoes,
  cadastroCompleto,
} from '../../../support/autocadastro/caso';
import { argentina } from '../../../support/autocadastro/paises';

// Trace sempre desligado: ele gravaria os headers do bypass de biometria
// (JAEI-6367), que carregam o segredo. Vídeo e capturas seguem o modo de evidência.
test.use({ trace: 'off' });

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
