import { randomInt } from 'node:crypto';
import type { Massa } from '../pais';
import { digits, pessoa } from './comum';

const dictionary = '0123456789ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';
const letter = () => 'BCDFGHJKLMNPRSTVZ'[randomInt(17)]!;

/**
 * CURP sintético de uma pessoa nascida em 30/01/1990. As letras do nome são
 * aleatórias para o documento não se repetir entre execuções.
 */
export function curp() {
  const initials = `${letter()}A${letter()}${letter()}`;
  const gender = randomInt(2) ? 'H' : 'M';
  const consonants = `${letter()}${letter()}${letter()}`;
  const partial = `${initials}900130${gender}DF${consonants}0`;
  const sum = [...partial].reduce(
    (t, c, i) => t + dictionary.indexOf(c) * (18 - i),
    0,
  );
  return `${partial}${(10 - (sum % 10)) % 10}`;
}

export function massaMx(): Massa {
  const data = pessoa('mx');
  return {
    ...data,
    document: curp(),
    phone: `55${digits(8)}`,
    postalCode: '01000',
    address: {
      street: 'Calle QA',
      direction: 'Calle QA',
      neighborhood: 'Colonia QA',
      number: digits(3),
      complement: 'Interior QA',
      reference: 'Parque',
    },
  };
}
