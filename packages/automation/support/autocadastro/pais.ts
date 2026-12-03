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
  /** Brasil (CEP) e México (código postal). */
  postalCode?: string;
};

export type Pais = {
  /** Código usado na URL do cadastro. */
  codigo: 'br' | 'ar' | 'co' | 'cl' | 'mx' | 'ec' | 'pe';
  nome: string;
  /** Listas da etapa de localização (`region-comuna` ou `direction`). */
  listasDeLocalizacao?: number;
  /**
   * O país exige biometria, que não é automatizável. O caso para no upload e é
   * marcado como bloqueado até existir o bypass de automação.
   */
  biometria?: boolean;
  /** Opção a escolher quando o upload pergunta qual documento será enviado. */
  documentoNoUpload?: string;
  massa: () => Massa;
};
