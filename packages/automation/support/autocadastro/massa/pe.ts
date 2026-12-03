import type { Massa } from '../pais';
import { digits, pessoa } from './comum';

export function massaPe(): Massa {
  return {
    ...pessoa('pe'),
    // DNI sintético de 8 dígitos.
    document: `${1 + Math.floor(Math.random() * 8)}${digits(7)}`,
    phone: `9${digits(8)}`,
    address: {
      zipCode: '15001',
      street: 'Avenida QA',
      direction: 'Avenida QA',
      number: digits(3),
      urbanization: 'Urbanizacion QA',
      complement: 'Dpto QA',
      reference: 'Referencia QA',
    },
  };
}
