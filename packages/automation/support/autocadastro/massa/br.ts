import type { Massa } from '../pais';
import { digits, pessoa } from './comum';

/** CPF sintético com dígitos verificadores. */
export function cpf() {
  // Começa em 1 para nunca gerar todos os dígitos iguais com zero.
  const value = [...`1${digits(7)}2`].map(Number);
  for (let i = 0; i < 2; i++) {
    const sum = value.reduce((t, d, j) => t + d * (value.length + 1 - j), 0);
    value.push(((sum * 10) % 11) % 10);
  }
  return value.join('');
}

export function massaBr(): Massa {
  return {
    ...pessoa('br'),
    document: cpf(),
    phone: `119${digits(8)}`,
    postalCode: '01001000',
    address: {
      street: 'Rua QA',
      neighborhood: 'Bairro QA',
      number: digits(3),
      complement: 'Sala QA',
      reference: 'Referencia QA',
    },
  };
}
