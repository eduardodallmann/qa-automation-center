import { randomInt } from 'node:crypto';

export const digits = (length: number) =>
  Array.from({ length }, () => randomInt(10)).join('');
const pick = <T>(values: readonly T[]) => values[randomInt(values.length)]!;

/** Dados pessoais sintéticos comuns aos países. */
export function pessoa(codigo: string) {
  const firstName = pick(['Mario', 'Lucia', 'Andres', 'Carla', 'Diego']);
  const lastName = `${pick(['Vera', 'Mora', 'Paz', 'Rios', 'Leon'])} ${pick(['Salas', 'Cueva', 'Andrade', 'Ortiz'])}`;
  const unique = `${Date.now().toString(36)}${digits(4)}`;
  return {
    firstName,
    lastName,
    name: `${firstName} ${lastName}`,
    email: `qa-${codigo}-${unique}@tuamaeaquelaursa.com`,
    birthday: '30/01/1990',
    // 10 caracteres: senhas longas deixam o botão da etapa desabilitado.
    password: `Qa@${digits(6)}x`,
  };
}
