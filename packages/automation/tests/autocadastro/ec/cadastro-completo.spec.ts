import { test } from '@playwright/test';
import {
  anotacoes,
  cadastroCompleto,
} from '../../../support/autocadastro/caso';
import { equador } from '../../../support/autocadastro/paises';

// No Windows, gravar o trace deste fluxo longo estoura o limite global de 10 min.
// Vídeo, capturas e relatório continuam conforme o modo de evidência.
if (process.platform === 'win32') test.use({ trace: 'off' });

test(
  'Autocadastro | EC | Cadastro completo - envia o registro',
  {
    tag: ['@id-autocadastro-ec-cadastro-completo', '@autocadastro', '@ec'],
    annotation: anotacoes(equador),
  },
  ({ page }, testInfo) => cadastroCompleto(equador, page, testInfo),
);
