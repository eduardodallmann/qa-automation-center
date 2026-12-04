/** Valores inválidos por campo e a mensagem observada em QA em 03/12/2026. */
export interface ValorInvalido {
  descricao: string;
  valor: string;
  mensagem: string;
}

export type Campo = 'document' | 'name' | 'phone';

export const nomeDoCampo: Record<Campo, string> = {
  document: 'documento',
  name: 'nome',
  phone: 'celular',
};

const documento = (
  vazio: string,
  incompleto: string,
  letrasAceitas = false,
): ValorInvalido[] => [
  { descricao: 'vazio', valor: '', mensagem: vazio },
  { descricao: 'um dígito', valor: '1', mensagem: incompleto },
  // Os campos numéricos descartam letras e ficam vazios.
  ...(letrasAceitas
    ? []
    : [{ descricao: 'só letras', valor: 'abcdef', mensagem: vazio }]),
];

const nome = (vazio: string, invalido: string): ValorInvalido[] => [
  { descricao: 'vazio', valor: '', mensagem: vazio },
  { descricao: 'sem sobrenome', valor: 'Maria', mensagem: invalido },
  { descricao: 'só números', valor: '12345', mensagem: invalido },
  { descricao: 'só símbolos', valor: '!@#$%', mensagem: invalido },
];

const mx = {
  vazio: 'Campo obligatorio',
  nome: 'Nombre inválido. Ingresa un nombre válido.',
  phone: 'Teléfono celular inválido. Ingresa un número válido.',
};

type Casos = Partial<Record<Campo, ValorInvalido[]>>;

/** A chave é o país ou, no México, o país e a variante sorteada pela LP. */
export const invalidos: Record<string, Casos> = {
  br: {
    document: documento('campo obrigatório', 'CPF inválido'),
    name: nome(
      'campo obrigatório',
      'Nome inválido. Insira um nome e sobrenome válido',
    ),
    phone: documento(
      'campo obrigatório',
      'Celular inválido. Informe um celular válido',
    ),
  },
  pe: {
    // Texto esperado em espanhol (confirmado como defeito em 04/12/2026): em QA
    // os casos do Peru reprovam enquanto a LP mostrar texto em português.
    document: documento(
      'campo obligatorio',
      'Documento inválido para el tipo seleccionado',
    ),
    name: nome('campo obligatorio', mx.nome),
    phone: documento(
      'campo obligatorio',
      'teléfono celular inválido. Ingresá un número válido',
    ),
  },
  ar: {
    document: documento(
      'Completá este campo para continuar.',
      'DNI incompleto o incorrecto. Revisá los números.',
    ),
  },
  co: {
    document: documento(
      'Completa este campo para continuar.',
      'Documento incorrecto. Revisa los números ingresados.',
    ),
  },
  cl: {
    document: documento(
      'Completa este campo para continuar.',
      'RUT incorrecto. Revisa los números y el dígito final.',
    ),
  },
  ec: {
    document: documento(
      'Completa este campo para continuar.',
      'Cédula incorrecta. Revisa los 10 números ingresados.',
    ),
  },
  'mx-control': {
    document: documento(
      'Completa este campo para continuar.',
      'CURP incorrecta. Revisa las 18 letras y números.',
      true,
    ),
  },
  'mx-with-document': {
    document: documento(
      mx.vazio,
      'CURP inválida. Ingresa una CURP válida.',
      true,
    ),
    name: nome(mx.vazio, mx.nome),
    phone: documento(mx.vazio, mx.phone),
  },
  'mx-without-document': {
    name: nome(mx.vazio, mx.nome),
    phone: documento(mx.vazio, mx.phone),
  },
};

/** Campos que o país pode exibir (no México depende da variante). */
export const camposDoPais = (codigo: string) => [
  ...new Set(
    Object.entries(invalidos)
      .filter(([chave]) => chave.split('-')[0] === codigo)
      .flatMap(([, casos]) => Object.keys(casos) as Campo[]),
  ),
];
