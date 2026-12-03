import { test } from '@playwright/test';
import {
  anotacoes,
  cadastroCompleto,
} from '../../../support/autocadastro/caso';
import { brasil } from '../../../support/autocadastro/paises';

// Trace sempre desligado: ele gravaria os headers do bypass de biometria
// (JAEI-6367), que carregam o segredo. Vídeo e capturas seguem o modo de evidência.
test.use({ trace: 'off' });

test(
  'Autocadastro | BR | Cadastro completo com biometria - envia o registro',
  {
    tag: [
      '@id-autocadastro-br-cadastro-completo',
      '@autocadastro',
      '@br',
      '@biometria',
    ],
    annotation: anotacoes(brasil),
  },
  ({ page }, testInfo) => cadastroCompleto(brasil, page, testInfo),
);
