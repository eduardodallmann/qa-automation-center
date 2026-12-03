import type { Massa } from '../pais';
import { digits, pessoa } from './comum';

/** Cédula sintética com dígito verificador módulo 10 (coeficientes 2 e 1). */
export function cedulaEc() {
  // Prefixo 171 (Pichincha), o mesmo da massa já usada em QA.
  const body = `171${digits(6)}`;
  const sum = [...body].reduce((total, character, index) => {
    const product = Number(character) * (index % 2 === 0 ? 2 : 1);
    return total + (product > 9 ? product - 9 : product);
  }, 0);
  return `${body}${(10 - (sum % 10)) % 10}`;
}

export function massaEc(): Massa {
  return {
    ...pessoa('ec'),
    document: cedulaEc(),
    phone: `9${digits(8)}`,
    address: {
      zipCode: '01000',
      direction: 'Calle QA',
      number: digits(3),
      complement: 'Depto QA',
      reference: 'Parque',
    },
  };
}
