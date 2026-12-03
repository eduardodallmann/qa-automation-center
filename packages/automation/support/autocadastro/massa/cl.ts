import { randomInt } from 'node:crypto';
import type { Massa } from '../pais';
import { digits, pessoa } from './comum';

/** RUT sintético com dígito verificador (módulo 11). */
export function rut() {
  const body = String(randomInt(10_000_000, 25_000_000));
  const sum = [...body]
    .reverse()
    .reduce((t, c, i) => t + Number(c) * (2 + (i % 6)), 0);
  const check = 11 - (sum % 11);
  return `${body}-${check === 11 ? '0' : check === 10 ? 'K' : check}`;
}

export function massaCl(): Massa {
  return {
    ...pessoa('cl'),
    document: rut(),
    phone: `9${digits(8)}`,
    address: {
      zipCode: '8320000',
      direction: 'Calle QA',
      number: digits(3),
      complement: 'Interior QA',
      reference: 'Parque',
    },
  };
}
