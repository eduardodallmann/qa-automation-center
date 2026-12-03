import type { Massa } from '../pais';
import { digits, pessoa } from './comum';

export function massaAr(): Massa {
  return {
    ...pessoa('ar'),
    document: `3${digits(7)}`,
    phone: `11${digits(8)}`,
    address: {
      zipCode: '6660',
      direction: 'Calle QA',
      number: digits(3),
      complement: 'Interior QA',
    },
  };
}
