export type Massa = {
  document: string;
  firstName: string;
  lastName: string;
  name: string;
  phone: string;
  email: string;
  birthday: string;
  password: string;
  /** Chave é o `name` do campo; só os campos exibidos são preenchidos. */
  address: Record<string, string>;
};

export type Pais = {
  /** Código usado na URL do cadastro. */
  codigo: 'ec' | 'pe';
  nome: string;
  listasDeLocalizacao: number;
  /** Opção a escolher quando o upload pergunta qual documento será enviado. */
  documentoNoUpload?: string;
  massa: () => Massa;
};
