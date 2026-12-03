import { randomInt } from 'node:crypto';

const digits = (length: number) =>
  Array.from({ length }, () => randomInt(10)).join('');
const pick = <T>(values: readonly T[]) => values[randomInt(values.length)]!;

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

export function massaEc() {
  const firstName = pick(['Mario', 'Lucia', 'Andres', 'Carla', 'Diego']);
  const lastName = `${pick(['Vera', 'Mora', 'Paz', 'Rios', 'Leon'])} ${pick(['Salas', 'Cueva', 'Andrade', 'Ortiz'])}`;
  const unique = `${Date.now().toString(36)}${digits(4)}`;
  return {
    document: cedulaEc(),
    firstName,
    lastName,
    name: `${firstName} ${lastName}`,
    phone: `9${digits(8)}`,
    email: `qa-ec-${unique}@tuamaeaquelaursa.com`,
    birthday: '30/01/1990',
    // 10 caracteres: senhas longas deixam o botão da etapa desabilitado.
    password: `Qa@${digits(6)}x`,
    address: {
      zipCode: '01000',
      direction: 'Calle QA',
      number: digits(3),
      complement: 'Depto QA',
      reference: 'Parque',
    },
  };
}
export type MassaEc = ReturnType<typeof massaEc>;
