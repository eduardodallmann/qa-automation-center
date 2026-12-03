import { test } from '@playwright/test';
import {
  anotacoes,
  cadastroCompleto,
} from '../../../support/autocadastro/caso';
import { colombia } from '../../../support/autocadastro/paises';

// Trace sempre desligado: ele gravaria os headers do bypass de biometria
// (JAEI-6367), que carregam o segredo. Vídeo e capturas seguem o modo de evidência.
test.use({ trace: 'off' });

test(
  'Autocadastro | CO | Cadastro completo com biometria - envia o registro',
  {
    tag: [
      '@id-autocadastro-co-cadastro-completo',
      '@autocadastro',
      '@co',
      '@biometria',
    ],
    annotation: anotacoes(colombia),
  },
  ({ page }, testInfo) => cadastroCompleto(colombia, page, testInfo),
);
