import { test } from '@playwright/test';
import {
  anotacoes,
  cadastroCompleto,
} from '../../../support/autocadastro/caso';
import { peru } from '../../../support/autocadastro/paises';

// No Windows, gravar o trace deste fluxo longo estoura o limite global de 10 min.
// Vídeo, capturas e relatório continuam conforme o modo de evidência.
if (process.platform === 'win32') test.use({ trace: 'off' });

test(
  'Autocadastro | PE | Cadastro completo - envia o registro',
  {
    tag: ['@id-autocadastro-pe-cadastro-completo', '@autocadastro', '@pe'],
    annotation: anotacoes(peru),
  },
  ({ page }, testInfo) => cadastroCompleto(peru, page, testInfo),
);
