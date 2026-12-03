import { test } from '@playwright/test';
import {
  anotacoes,
  cadastroCompleto,
} from '../../../support/autocadastro/caso';
import { colombia } from '../../../support/autocadastro/paises';

// No Windows, gravar o trace deste fluxo longo estoura o limite global de 10 min.
// Vídeo, capturas e relatório continuam conforme o modo de evidência.
if (process.platform === 'win32') test.use({ trace: 'off' });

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
