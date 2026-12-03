import { massaBr } from '../autocadastro/massa/br';
import { massaCo } from '../autocadastro/massa/co';
import { massaMx } from '../autocadastro/massa/mx';
import { massaPe } from '../autocadastro/massa/pe';
import { cpf } from '../autocadastro/massa/br';
import { digits, pessoa } from '../autocadastro/massa/comum';
import type { Massa } from '../autocadastro/pais';

export interface PaisLp {
  codigo: 'br' | 'ar' | 'pe' | 'co' | 'cl' | 'mx' | 'ec';
  nome: string;
  caminho: string;
  /** Valor de `country` no link de cadastro; ausente quando o formulário é na própria LP. */
  parametroCadastro?: string;
  /** A LP sorteia um formato por visita (Canary), informado no endereço. */
  canary?: boolean;
  massa: () => Massa;
}

// AR, CL e EC: só o documento é preenchido na primeira tela do cadastro.
const documentoSimples = (codigo: string, document: () => string) => () => ({
  ...pessoa(codigo),
  document: document(),
  phone: '',
  address: {},
});

export const paisesLp: readonly PaisLp[] = [
  {
    codigo: 'br',
    nome: 'Brasil',
    caminho: '/queroserconsultora',
    massa: () => ({ ...massaBr(), document: cpf() }),
  },
  {
    codigo: 'ar',
    nome: 'Argentina',
    caminho: '/ar/quiero-ser-consultora',
    parametroCadastro: 'argentina',
    massa: documentoSimples('ar', () => `3${digits(7)}`),
  },
  {
    codigo: 'pe',
    nome: 'Peru',
    caminho: '/pe/quiero-ser-consultora',
    massa: massaPe,
  },
  {
    codigo: 'co',
    nome: 'Colômbia',
    caminho: '/co/quiero-ser-consultora',
    parametroCadastro: 'co',
    massa: massaCo,
  },
  {
    codigo: 'cl',
    nome: 'Chile',
    caminho: '/cl/quiero-ser-consultora',
    parametroCadastro: 'cl',
    massa: documentoSimples('cl', () => '11111111-1'),
  },
  {
    codigo: 'mx',
    nome: 'México',
    caminho: '/mx/quiero-ser-consultora',
    canary: true,
    massa: massaMx,
  },
  {
    codigo: 'ec',
    nome: 'Equador',
    caminho: '/ec/quiero-ser-consultora',
    parametroCadastro: 'ec',
    massa: documentoSimples('ec', () => '1710034065'),
  },
];
