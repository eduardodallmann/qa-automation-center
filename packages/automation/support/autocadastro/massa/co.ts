import type { Massa } from '../pais';
import { digits, pessoa } from './comum';

export function massaCo(): Massa {
  return {
    ...pessoa('co'),
    document: `1${digits(9)}`,
    phone: `3${digits(9)}`,
    address: {
      zipCode: '01000',
      direction: 'Calle QA',
      number: digits(3),
      complement: 'Interior QA',
      reference: 'Referencia QA',
    },
  };
}
