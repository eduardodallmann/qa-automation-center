import { test } from '@playwright/test';
import {
  anotacoes,
  cadastroCompleto,
} from '../../../support/autocadastro/caso';
import { brasil } from '../../../support/autocadastro/paises';

// No Windows, gravar o trace deste fluxo longo estoura o limite global de 10 min.
// Vídeo, capturas e relatório continuam conforme o modo de evidência.
if (process.platform === 'win32') test.use({ trace: 'off' });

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
